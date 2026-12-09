import type { IExternalRunContext } from '@jupyterlite/cockle';
import { ansi, delay, ExitCode, PosixSignal, Termios } from '@jupyterlite/cockle';

// External command with different behaviour depending on supplied args, to test
// external command functionality.
export async function externalCommand(context: IExternalRunContext): Promise<number> {
  const { args } = context;

  if (args.includes('onsignal')) {
    // Use this with sleep, stdin or stdinchar args to keep the command running to receive signals.
    context.onPosixSignal(PosixSignal.SIGWINCH, () => {
      const { rows, columns } = context.size();
      context.stdout.write(`onsignal: SIGWINCH rows ${rows} x columns ${columns}\n`);
    });
    context.onPosixSignal(PosixSignal.SIGINT, () => {
      context.stdout.write('onsignal: SIGINT\n');
    });
  }

  if (args.includes('environment')) {
    context.environment.set('TEST_VAR', '23');
    context.environment.delete('TEST_VAR2');
  }

  if (args.includes('name')) {
    context.stdout.write(context.name + '\n');
  }

  if (args.includes('stdout')) {
    context.stdout.write('Output line 1\n');
    context.stdout.write('Output line 2\n');
  }

  if (args.includes('stderr')) {
    context.stderr.write('Error message\n');
  }

  if (args.includes('color')) {
    const { stdout } = context;
    const useColor = stdout.isTerminal();
    for (let j = 0; j < 16; j++) {
      let line = '';
      for (let i = 0; i < 32; i++) {
        if (useColor) {
          line += ansi.styleRGB((i + 1) * 8 - 1, 128, (j + 1) * 16 - 1);
        }
        line += String.fromCharCode(65 + i);
        if (useColor) {
          line += ansi.styleReset;
        }
      }
      stdout.write(line + '\n');
    }
  }

  if (args.includes('stdin')) {
    // Read until EOT, echoing back as upper case. Line buffering.
    const { stdin, stdout } = context;
    let stop = false;
    while (!stop) {
      const chars = await stdin.readAsync(null);
      if (chars.length === 0 || chars.endsWith('\x04')) {
        stop = true;
      } else {
        stdout.write(chars.toUpperCase());
      }
    }
  }

  if (args.includes('stdinchar')) {
    // Read until EOT, echoing back as upper case. Char buffering.
    const { stdin, stdout, termios } = context;
    const oldTermios = termios.get();
    const newTermios = Termios.cloneFlags(oldTermios);
    newTermios.c_lflag &= ~Termios.LocalFlag.ICANON;
    termios.set(newTermios);

    let stop = false;
    while (!stop) {
      const chars = await stdin.readAsync(null);
      if (chars.length === 0 || chars.endsWith('\x04')) {
        stop = true;
      } else {
        stdout.write(chars.toUpperCase());
      }
    }

    termios.set(oldTermios);
  }

  if (args.includes('shellId')) {
    context.stdout.write(`shellId: ${context.shellId}\n`);
  }

  if (args.includes('size')) {
    const { rows, columns } = context.size();
    context.stdout.write(`size: rows ${rows} x columns ${columns}\n`);
  }

  if (args.includes('sleep')) {
    await delay(2000); // 2 second sleep.
  }

  if (args.includes('throw')) {
    throw new Error(`This is an error thrown by external command ${context.name}`);
  }

  if (args.includes('exitCode')) {
    return ExitCode.GENERAL_ERROR;
  }
  return ExitCode.SUCCESS;
}
