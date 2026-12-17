import { DynamicallyLoadedCommandRunner } from './dynamically_loaded_command_runner';
import type { IRunContext } from '../../context';
import { LoadCommandError } from '../../error_exit_code';
import { ExitCode } from '../../exit_code';
import type { IInput, IOutput } from '../../io';
import { PosixSignal } from '../../posix_signal';
import { SharedFS } from '../../shared_fs';
import type { Termios } from '../../termios';
import type { MainModule } from '../../types/wasm_module';
import { CommandType } from '../command_type';
import type { CommandModule } from '../module';
import { Utf8InputBuffer } from '../utf8_input_buffer';

/**
 * Number of characters of stdin to read and convert to UTF-8 at a time. Reading and converting
 * characters in chunks is much faster than one character at a time.
 */
const INPUT_CHARS_PER_READ = 8192;

export class WasmCommandRunner extends DynamicallyLoadedCommandRunner {
  constructor(readonly module: CommandModule) {
    super(module);
  }

  get commandType(): CommandType {
    return CommandType.Wasm;
  }

  async run(context: IRunContext): Promise<number> {
    const { name, args, workerIO, commandId, fileSystem, stdin, stdout, stderr, termios, size } =
      context;
    const { commandStateChangedCallback } = context.commandRegistry;
    // The following workaround is not required for emscripten 6x, and can eventually be removed.
    const avoidInfinitePollTimeout = name === 'less';

    const start = performance.now();
    const wasmModule = await this.module.load();
    // A WebAssembly module is a function, a JavaScript module is an object.
    if (typeof wasmModule !== 'function') {
      throw new LoadCommandError(name);
    }

    // Buffer which converts the UTF-16 characters of terminal input into the UTF-8 bytes of a wasm
    // command, retaining bytes which do not fit in a read buffer until the next read.
    const inputBytes = new Utf8InputBuffer();

    function getTermios(tty: any): Termios.IFlags {
      return termios.get();
    }

    function setTermios(tty: any, optional_actions: any, data: Termios.IFlags) {
      // TODO: handle optional_actions
      termios.set(data);
      return 0;
    }

    function getSize(tty: any): [number, number] {
      const { rows, columns } = size();
      return [rows, columns];
    }

    // True if the command handles POSIX signals, in which case errnoError is the Emscripten
    // FS.ErrnoError.
    let handlesSignals = false;
    let errnoError: any;

    function poll(stream: any, timeoutMs: number): number {
      // Constants.
      const POLLIN = 1;
      const POLLOUT = 4;

      // Emscripten 6 calls poll(stream) without a timeout, treat this as non-blocking.
      timeoutMs ??= 0;

      if (avoidInfinitePollTimeout && timeoutMs < 0) {
        // `less` polls multiple file descriptors at the same time with infinite timeout which end
        // up running sequentially here, workaround is for them to return immediately.
        timeoutMs = 0;
      }

      let readable = inputBytes.length > 0;
      if (!readable) {
        // A blocking terminal poll returns early without input if a POSIX signal such as SIGWINCH
        // is received. Unlike read, this does not throw EINTR but returns no events so that it
        // looks like a timeout. This is because some emscripten versions call this from their poll
        // syscall without catching FS.ErrnoError, so throwing it would crash the command.
        // If the command does not handle signals then keep waiting, as a poll with an infinite
        // timeout should only return when input is available.
        do {
          readable = stdin.isTerminal() ? stdin.poll(timeoutMs) : workerIO.pollInput(timeoutMs);
        } while (!readable && timeoutMs < 0 && !handlesSignals);
      }
      const writable = true;
      return (readable ? POLLIN : 0) | (writable ? POLLOUT : 0);
    }

    function read(
      stream: any,
      buffer: Int8Array,
      offset: number,
      length: number,
      position: any
    ): number {
      if (length === 0) {
        // No buffer to store in.
        return 0;
      }

      if (handlesSignals && inputBytes.length === 0) {
        // Command handles POSIX signals, so a blocking read is interrupted by a signal such as
        // SIGWINCH. Wait using poll as it returns without input if a signal is received. Not
        // needed if there are bytes remaining from a previous read, such as the rest of a
        // multi-byte UTF-8 character.
        const readable = stdin.isTerminal() ? stdin.poll(-1) : workerIO.pollInput(-1);
        if (!readable) {
          throw new errnoError(27); // EINTR
        }
      }

      if (inputBytes.length === 0) {
        inputBytes.fill(
          maxChars => (stdin.isTerminal() ? stdin.read(maxChars) : workerIO.read(maxChars)),
          length
        );
      }

      // Do not pass more bytes to the wasm command than fit in the buffer.
      const bytes = inputBytes.take(length);
      buffer.set(bytes, offset);
      return bytes.length;
    }

    // Decoders for terminal stdout and stderr, one per stream for the duration of this command.
    // Streaming decode retains an incomplete multi-byte character until the rest of its bytes
    // arrive, as a command may flush in the middle of a character.
    const stdoutDecoder = new TextDecoder('utf-8');
    const stderrDecoder = new TextDecoder('utf-8');

    function write(
      stream: any,
      buffer: Int8Array,
      offset: number,
      length: number,
      pos: any
    ): number {
      if (length === 0) {
        return 0;
      }

      const chars = buffer.subarray(offset, offset + length);
      const isStderr = stream.path === '/dev/tty1';
      const decoder = isStderr ? stderrDecoder : stdoutDecoder;
      const text = decoder.decode(chars, { stream: true });
      if (text.length > 0) {
        const output = isStderr ? stderr : stdout;
        output.write(text);
      }
      return length;
    }

    let exitCode: number | undefined;

    function setExitCode(moduleExitCode: number) {
      if (exitCode === undefined) {
        exitCode = moduleExitCode;
      }
    }

    // Output handlers which buffer bytes until a line ends or the command has finished. A single
    // handler is used when stdout and stderr are the same stream (e.g. 'cmd &> file') so that the
    // bytes are kept in the order the command wrote them.
    const stdoutHandler = this._outputHandler(stdout);
    const stderrHandler = stdout === stderr ? stdoutHandler : this._outputHandler(stderr);

    // Set if a file used by the module cannot be located, as the module may not pass on the error
    // that is thrown.
    let locateFileFailed = false;

    // Directories created when loading the command's .data file, to remove when it has finished.
    const dataDirectories: string[] = [];

    const wasm = await wasmModule({
      thisProgram: name,
      arguments: args,
      locateFile: (path: string) => {
        try {
          return this.module.locateFile(path);
        } catch (err) {
          locateFileFailed = true;
          throw err;
        }
      },
      onExit: (moduleExitCode: number) => setExitCode(moduleExitCode),
      quit: (moduleExitCode: number, toThrow: any) => setExitCode(moduleExitCode),
      preRun: [
        (module: MainModule) => {
          if (locateFileFailed) {
            // Do not run the command without one of its files, such as a .data file.
            throw new LoadCommandError(name);
          }

          const { ENV, FS, TTY } = module;

          if (FS !== undefined) {
            const sharedFS = fileSystem.FS;
            const PROXYFS = module.PROXYFS ?? fileSystem.PROXYFS;

            // Emscripten's PROXYFS has no `dup`, so a duplicated stream shares the stream of the
            // shared file system with the original, and closing either of them closes it for both.
            // If so, give each duplicate its own stream so that `dup`, `dup2` and `freopen` work on
            // proxied files, such as `lua` reopening a bytecode file to read it as binary.
            if (PROXYFS.stream_ops.dup === undefined) {
              PROXYFS.stream_ops.dup = (stream: any) => {
                stream.nfd = sharedFS.dupStream(stream.nfd);
              };
            }

            // Proxy directories from shared file system into wasm command file system.
            const excluded = [...SharedFS.WASM_DIRECTORIES_NOT_SHARED, '/..', '/.'];
            const dirsToProxy = (sharedFS.readdir('/') as string[])
              .map(name => `/${name}`)
              .filter(name => !excluded.includes(name));
            dirsToProxy.forEach(dirToProxy => {
              try {
                if (FS.analyzePath(dirToProxy).exists) {
                  FS.chmod(dirToProxy, SharedFS.TOP_LEVEL_DIRECTORY_PERMISSIONS);
                } else {
                  FS.mkdir(dirToProxy, SharedFS.TOP_LEVEL_DIRECTORY_PERMISSIONS);
                }
                FS.mount(PROXYFS, { root: dirToProxy, fs: sharedFS }, dirToProxy);
              } catch (err: any) {
                console.error(`Failed to proxy directory ${dirToProxy}`);
              }
            });

            // Set permissions of wasm directories that are not proxied.
            SharedFS.WASM_DIRECTORIES_NOT_SHARED.forEach(dir => {
              try {
                FS.chmod(dir, SharedFS.TOP_LEVEL_DIRECTORY_PERMISSIONS);
              } catch (err: any) {
                console.error(`Failed to chmod ${dir}`);
              }
            });

            // Set permissions of root directory.
            try {
              FS.chmod('/', SharedFS.ROOT_DIRECTORY_PERMISSIONS);
            } catch (err: any) {
              console.error('Failed to chmod of root directory');
            }

            FS.chdir(sharedFS.cwd());

            // A command's .data file is loaded after this preRun, and its LZ4 loader assumes that
            // the parent directory of each file is in memory and so has `contents`. A PROXYFS
            // directory does not, so add empty `contents` to allow the files of the .data file to
            // be overlaid on a proxied directory, such as `/etc/vimrc` in `vim`. If the shared file
            // system has a file of the same name, the .data file's copy is used by this command.
            // The files of the .data file are also added to the listing of the proxied directory,
            // which otherwise only contains the files of the shared file system, so that they can
            // be found using wildcards such as `/usr/local/share/nano/*.nanorc` in `nano`.
            // This workaround may be sensitive to emscripten version.
            const LZ4 = (module as any).LZ4;
            if (LZ4 !== undefined) {
              const createNode = LZ4.createNode;
              LZ4.createNode = (parent: any, ...rest: any[]) => {
                if (parent && parent.contents === undefined) {
                  parent.contents = {};
                  const { readdir } = parent.node_ops;
                  parent.node_ops = {
                    ...parent.node_ops,
                    readdir: (node: any) => [
                      ...new Set([...readdir(node), ...Object.keys(node.contents)])
                    ]
                  };
                }
                return createNode.call(LZ4, parent, ...rest);
              };
            }

            const createPath = FS.createPath;
            (FS as any).createPath = (parent: any, path: string, ...rest: any[]) => {
              let current = typeof parent === 'string' ? parent : FS.getPath(parent);
              for (const part of path.split('/').filter(Boolean)) {
                current = fileSystem.PATH.join2(current, part);
                if (!sharedFS.analyzePath(current).exists) {
                  dataDirectories.push(current);
                }
              }
              return (createPath as any)(parent, path, ...rest);
            };
          }

          if (ENV !== undefined) {
            // Copy environment variables into command.
            context.environment.copyIntoCommand(module.ENV!);
          }

          if (TTY !== undefined) {
            const { default_tty_ops, default_tty1_ops, stream_ops } = module.TTY;

            // Monkey patch get/set termios and get window size.
            default_tty_ops.ioctl_tcgets = getTermios;
            default_tty_ops.ioctl_tcsets = setTermios;
            default_tty_ops.ioctl_tiocgwinsz = getSize;

            default_tty1_ops.ioctl_tcgets = getTermios;
            default_tty1_ops.ioctl_tcsets = setTermios;
            default_tty1_ops.ioctl_tiocgwinsz = getSize;

            // May only need to be for some TTYs?
            stream_ops.poll = poll;
            stream_ops.read = read;
            stream_ops.write = write;
          }

          if (module._raise !== undefined) {
            // Pass POSIX signals such as SIGWINCH to the command's own signal handlers.
            const raise = module._raise;
            const callback = (signal: PosixSignal) => {
              raise(signal);
            };
            context.posixSignalCallbacks.set(PosixSignal.SIGINT, callback);
            context.posixSignalCallbacks.set(PosixSignal.SIGWINCH, callback);
            handlesSignals = true;
            errnoError = FS?.ErrnoError;
          }

          if (FS !== undefined) {
            // Create the standard streams, which Emscripten would otherwise do just after preRun.
            // It creates a standard stream that is not a terminal from its input or output handler
            // as a character device. Report it as a FIFO instead, as commands such as rg use fstat
            // to check if stdin is a pipe or file. Only the mode reported by getattr is changed,
            // the node remains a character device so that it can be opened with O_TRUNC. A redirect
            // from a file is also reported as a FIFO as it is read sequentially and cannot be
            // seeked.
            FS.init();
            const streams: [string, IInput | IOutput][] = [
              ['/dev/stdin', stdin],
              ['/dev/stdout', stdout],
              ['/dev/stderr', stderr]
            ];
            for (const [path, stream] of streams) {
              if (!stream.isTerminal()) {
                const { node } = FS.lookupPath(path);
                const { getattr } = node.node_ops;
                // Copy node_ops as it is shared by all character device nodes.
                node.node_ops = {
                  ...node.node_ops,
                  getattr: (node: any) => {
                    const attr = getattr(node);
                    attr.mode = (attr.mode & ~SharedFS.S_IFMT) | SharedFS.S_IFIFO;
                    return attr;
                  }
                };
              }
            }
          }

          commandStateChangedCallback({ commandId, state: 'running' });
        }
      ],
      stdin: this._inputHandler(stdin),
      stderr: stderrHandler?.write,
      stdout: stdoutHandler?.write
    })
      .catch((err: unknown) => {
        throw locateFileFailed ? new LoadCommandError(name) : err;
      })
      .finally(() => {
        this.module.release();

        // Remove the directories created for the .data file, deepest first.
        for (const dir of dataDirectories.reverse()) {
          try {
            fileSystem.FS.rmdir(dir);
          } catch {
            // Directory is not empty, or is not in the shared file system.
          }
        }
      });

    // Flush the remaining output bytes.
    stdoutHandler?.flush();
    stderrHandler?.flush();

    // Emit the replacement character for an incomplete character at the end of terminal output.
    const stdoutRemaining = stdoutDecoder.decode();
    if (stdoutRemaining.length > 0) {
      stdout.write(stdoutRemaining);
    }
    const stderrRemaining = stderrDecoder.decode();
    if (stderrRemaining.length > 0) {
      stderr.write(stderrRemaining);
    }

    if (exitCode === undefined) {
      exitCode = ExitCode.CANNOT_RUN_COMMAND;
    } else {
      if (Object.prototype.hasOwnProperty.call(wasm, 'FS')) {
        const FS = wasm.FS;
        for (const stream of [FS.streams[1], FS.streams[2]]) {
          if (stream !== null && !FS.isClosed(stream)) {
            FS.close(stream);
          }
        }
      }
    }

    const end = performance.now();
    console.debug(`Cockle ${name} load and run time ${(end - start).toFixed(1)} ms`);
    return exitCode;
  }

  /**
   * By default a WebAssembly command assumes stdin, stdout and stderr are terminals (TTYs).
   * If this is not the case, provide an input reading or output writing wrapper.
   * With this, WebAssembly commands can use `isatty` correctly.
   * The wrapper returns the UTF-8 bytes expected by the WebAssembly command, one byte at a time.
   */
  private _inputHandler(input: IInput): (() => number | null | undefined) | undefined {
    if (!input.isTerminal()) {
      // Separate buffer from that used for terminal input.
      const inputBytes = new Utf8InputBuffer();
      const readChars = (maxChars: number) => input.read(maxChars);
      return () => {
        inputBytes.fill(readChars, INPUT_CHARS_PER_READ);
        return inputBytes.readByte();
      };
    }
    return undefined;
  }

  /**
   * The WebAssembly command writes UTF-8 bytes, one at a time. Decode them to characters using a
   * streaming decoder, as a multi-byte character may be split over multiple calls, and batch the
   * bytes before passing them to the output. The returned write function must be called with one
   * byte at a time, then flush() must be called when the command has finished.
   */
  private _outputHandler(
    output: IOutput
  ): { write: (x: number) => void; flush: () => void } | undefined {
    if (output.isTerminal()) {
      return undefined;
    }

    const decoder = new TextDecoder('utf-8');
    const staging = new Uint8Array(1024);
    let count = 0;

    const flush = (final: boolean) => {
      let text = '';
      if (count > 0) {
        text = decoder.decode(staging.subarray(0, count), { stream: !final });
        count = 0;
      } else if (final) {
        // Emit the replacement character for an incomplete character at the end of the output.
        text = decoder.decode();
      }
      if (text.length > 0) {
        output.write(text);
      }
    };

    return {
      write: (x: number) => {
        staging[count++] = x;
        if (count === staging.length || x === 10) {
          // Flush when the buffer is full, or at the end of a line, so that the output is
          // available incrementally.
          flush(false);
        }
      },
      flush: () => flush(true)
    };
  }
}
