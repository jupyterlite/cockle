import { parseAssignment } from './assignment';
import { expandFilenames } from './filename_expansion';
import { findCommandRunner } from './find_exe';
import { applyRedirects } from './redirects';
import { Aliases } from '../aliases';
import { ansi } from '../ansi';
import type { IRunContext } from '../context';
import type { IShellImpl } from '../defs_internal';
import { Environment } from '../environment';
import { ErrorExitCode, FindCommandError, GeneralError } from '../error_exit_code';
import { ExitCode } from '../exit_code';
import type { SubstitutionResult } from '../expand';
import { expandAssignment, resolveSubstitutions, splitTokenFields } from '../expand';
import { History } from '../history';
import type { IHistoryExpansion } from '../history_expansion';
import { expandHistory, HistoryExpansionError } from '../history_expansion';
import type { IInput, IOutput } from '../io';
import { Pipe, TerminalInput, TerminalOutput } from '../io';
import { CommandNode, parse, PipeNode } from '../parse';
import { Termios } from '../termios';

export interface ICommandExecutorHost {
  output(text: string): void;
  outputPrompt(promptIndex?: number): Promise<void>;
  setExitCode(exitCode: number): void;
}

export class CommandExecutor {
  constructor(
    private readonly _options: IShellImpl.IOptions,
    private readonly _runContext: IRunContext,
    private readonly _stderr: TerminalOutput,
    private readonly _dummyInput: IInput,
    private readonly _dummyOutput: IOutput,
    private readonly _host: ICommandExecutorHost
  ) {}

  async runCommands(line: string): Promise<void> {
    this._commandListStopped = false;
    const cmdText = this._expandHistory(line);
    if (cmdText === undefined) {
      return;
    }

    await this._options.enableBufferedStdinCallback(true);
    this._options.termios.setDefault();

    this._runContext.history.add(cmdText);

    let exitCode!: number;
    const stdin = new TerminalInput(
      timeoutMs => this._runContext.workerIO.pollInput(timeoutMs),
      maxChars => this._runContext.workerIO.read(maxChars),
      maxChars => this._runContext.workerIO.readAsync(maxChars, -1) // -1 means infinite wait
    );
    const stdout = new TerminalOutput(text => this._host.output(text));
    const stderr = this._stderr;
    try {
      exitCode = await this._runNodes(cmdText, stdin, stdout, stderr);
    } catch (error) {
      exitCode = this._reportError(error, stderr);
    } finally {
      exitCode = exitCode ?? ExitCode.GENERAL_ERROR;
      this._host.setExitCode(exitCode);

      this._options.termios.setDefault();
      await this._options.enableBufferedStdinCallback(false);
    }
  }

  /**
   * Replace the history events in a line that is typed at the prompt, if that is on, showing the
   * line that results as bash does. The history keeps that line.
   * @returns The line to run, or undefined if there is nothing to run: the line is not valid and
   * is not added to the history.
   */
  private _expandHistory(line: string): string | undefined {
    const { history } = this._runContext;
    let expanded: IHistoryExpansion;
    try {
      expanded = expandHistory(line, history);
    } catch (error) {
      if (!(error instanceof HistoryExpansionError)) {
        throw error;
      }
      // Does not set exit code.
      const text = this._options.color
        ? ansi.styleBoldRed + error.message + ansi.styleReset
        : error.message;
      this._host.output(`${text}\n`);
      return undefined;
    }
    if (!expanded.changed) {
      return line;
    }
    this._host.output(`${expanded.text}\n`);
    return expanded.text;
  }

  /** Execute an already submitted command list without changing history, prompts or terminal IO. */
  private async _runNodes(
    source: string,
    input: IInput,
    output: IOutput,
    error: IOutput
  ): Promise<number> {
    const nodes = parse(source, true, this._runContext.aliases);
    let exitCode: number = ExitCode.SUCCESS;
    for (const node of nodes) {
      if (
        (node.separator === '&&' && exitCode !== 0) ||
        (node.separator === '||' && exitCode === 0)
      ) {
        continue;
      }
      try {
        if (node instanceof CommandNode) {
          exitCode = await this._runCommand(node, input, output, error, false);
        } else if (node instanceof PipeNode) {
          let previous: Pipe | undefined;
          for (let i = 0; i < node.commands.length; i++) {
            const stdin = i === 0 ? input : previous!.input;
            const stdout = i === node.commands.length - 1 ? output : (previous = new Pipe());
            exitCode = await this._runCommand(node.commands[i], stdin, stdout, error, true);
            if (this._commandListStopped) {
              break;
            }
          }
        } else {
          throw new GeneralError(`Expected CommandNode or PipeNode not ${node}`);
        }
      } catch (err) {
        exitCode = this._reportError(err, error);
        this._commandListStopped = true;
      }
      this._runContext.environment.set('?', `${exitCode}`);
      if (this._commandListStopped) {
        break;
      }
    }
    return exitCode;
  }

  /** Share filesystem contents and stdin, but restore the invoking shell's mutable state. */
  private async _capture(
    source: string,
    input: IInput,
    error: IOutput,
    environment: Environment
  ): Promise<{ output: string; exitCode: number }> {
    const saved = { ...this._runContext };
    const cwd: string = saved.fileSystem.FS.cwd();
    const flags = Termios.cloneFlags(saved.termios.get());
    const stopped = this._commandListStopped;
    const output = new Pipe();
    const aliases = new Aliases(saved.aliases);
    const history = new History();
    for (let i = 0; ; i++) {
      const command = saved.history.at(i);
      if (command === null) {
        break;
      }
      history.add(command);
    }
    this._runContext.environment = new Environment(environment);
    this._runContext.aliases = aliases;
    this._runContext.history = history;
    this._runContext.terminate = () => {
      this._commandListStopped = true;
    };
    this._commandListStopped = false;
    try {
      let exitCode: number;
      try {
        exitCode = await this._runNodes(source, input, output, error);
      } catch (err) {
        exitCode = this._reportError(err, error);
      }
      return { output: output.allContent, exitCode };
    } finally {
      Object.assign(this._runContext, saved);
      this._commandListStopped = stopped;
      saved.termios.set(flags);
      saved.fileSystem.FS.chdir(cwd);
    }
  }

  private _reportError(error: unknown, output: IOutput): number {
    output.write(`${error}\n`);
    output.flush();
    return error instanceof ErrorExitCode ? error.exitCode : ExitCode.GENERAL_ERROR;
  }

  private async _runCommand(
    commandNode: CommandNode,
    input: IInput,
    output: IOutput,
    error: IOutput,
    inPipeline: boolean
  ): Promise<number> {
    const head = commandNode.name;
    const tokens = head !== undefined ? [head, ...commandNode.suffix] : [];

    let k = 0;
    while (k < tokens.length && parseAssignment(tokens[k]) !== undefined) {
      k++;
    }
    const savedEnvironment = this._runContext.environment;
    let expansionEnvironment = savedEnvironment;
    let substitutionExitCode: number = ExitCode.SUCCESS;
    const substitute = async (
      source: string,
      stdin: IInput = input,
      stderr: IOutput = error
    ): Promise<SubstitutionResult> => {
      const previousExitCode = expansionEnvironment.get('?') ?? '0';
      const result = await this._capture(source, stdin, stderr, expansionEnvironment);
      substitutionExitCode = result.exitCode;
      expansionEnvironment.set('?', `${result.exitCode}`);
      return { ...result, previousExitCode };
    };

    // Arguments see the invoking shell, not a temporary NAME=value command prefix.
    const words: string[] = [];
    for (let i = k; i < tokens.length; i++) {
      const token = tokens[i];
      const resolved = token.substitutions?.length
        ? await resolveSubstitutions(token, substitute)
        : token;
      if (i === k && !token.substitutions?.length) {
        words.push(resolved.value);
      } else {
        const fields = splitTokenFields(resolved, savedEnvironment);
        words.push(...expandFilenames(fields, this._runContext.fileSystem));
      }
    }

    // Assignments are scalar and evaluated left to right; assignment-only commands persist.
    const temporary = k > 0 && (words.length > 0 || inPipeline);
    const environment = temporary ? new Environment(savedEnvironment) : savedEnvironment;
    expansionEnvironment = environment;
    for (let i = 0; i < k; i++) {
      const token = tokens[i];
      const [name] = parseAssignment(token)!;
      const resolved = token.substitutions?.length
        ? await resolveSubstitutions(token, substitute)
        : token;
      environment.set(name, expandAssignment(resolved, environment).slice(name.length + 1));
    }

    expansionEnvironment = words.length > 0 ? savedEnvironment : environment;
    ({ input, output, error } = await applyRedirects(
      commandNode,
      input,
      output,
      error,
      expansionEnvironment,
      this._runContext.fileSystem,
      this._dummyInput,
      this._dummyOutput,
      substitute
    ));
    if (words.length === 0) {
      this._flushOutputs(output, error);
      return substitutionExitCode;
    }

    const [name, ...args] = words;
    const runner = findCommandRunner(
      name,
      this._runContext.commandRegistry,
      environment,
      this._runContext.fileSystem
    );
    if (runner === null) {
      this._commandListStopped = true;
      const exitCode = this._reportError(new FindCommandError(name), error);
      this._flushOutputs(output, error);
      return exitCode;
    }
    const commandId = ++this._commandId;
    let exitCode: number = ExitCode.GENERAL_ERROR;
    try {
      this._runContext.commandId = commandId;
      this._runContext.name = name;
      this._runContext.args = [...args];
      this._runContext.stdin = input;
      this._runContext.stdout = output;
      this._runContext.stderr = error;
      this._runContext.environment = environment;

      this._options.commandStateChangedCallback({
        commandId,
        name,
        args,
        state: 'loading'
      });

      exitCode = await runner.run(this._runContext);
    } catch (err) {
      exitCode = this._reportError(err, error);
      this._commandListStopped = true;
    } finally {
      this._flushOutputs(output, error);

      // Reset properties of IContext.
      this._runContext.commandId = -1;
      this._runContext.name = '';
      this._runContext.args = [];
      this._runContext.stdin = this._dummyInput;
      this._runContext.stdout = this._dummyOutput;
      this._runContext.stderr = this._dummyOutput;
      this._runContext.posixSignalCallbacks.clear();

      if (temporary) {
        this._runContext.environment = savedEnvironment;
      }

      // Emit 'finished' even if the command throws, but only if 'loading' was emitted.
      if (commandId !== -1) {
        this._options.commandStateChangedCallback({
          commandId,
          exitCode,
          state: 'finished'
        });
      }
    }
    return exitCode;
  }

  /**
   * Flush the output and error streams, ensuring that any buffered data is written out.
   * If the output and error streams are the same, flush only once to avoid truncating the file.
   * @param output The output stream to be flushed.
   * @param error The error stream to be flushed.
   */
  private _flushOutputs(output: IOutput, error: IOutput): void {
    if (error === output) {
      output.flush();
    } else {
      error.flush();
      output.flush();
    }
  }

  private _commandId = -1;
  private _commandListStopped = false;
}
