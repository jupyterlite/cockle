/**
 * The same functionality as external_command.ts but using Options with tab completion.
 */
import type {
  IExternalRunContext,
  IExternalTabCompleteContext,
  IExternalTabCompleteResult
} from '@jupyterlite/cockle';
import {
  ansi,
  CommandArguments,
  delay,
  ExitCode,
  PositionalArguments,
  PosixSignal,
  Termios
} from '@jupyterlite/cockle';

class TestArguments extends CommandArguments {
  positional = new PositionalArguments({
    tabComplete: async (context: IExternalTabCompleteContext) => ({
      possibles: [
        'color',
        'environment',
        'exitCode',
        'name',
        'onsignal',
        'shellId',
        'size',
        'sleep',
        'stderr',
        'stdin',
        'stdinchar',
        'stdout',
        'throw'
      ]
    })
  });
}

export async function externalTabComplete(
  context: IExternalTabCompleteContext
): Promise<IExternalTabCompleteResult> {
  // Used to test that the environment is available.
  const testVar = context.environment.get('TEST_TAB_VAR');
  if (testVar !== undefined) {
    console.log(`${context.name} TEST_TAB_VAR=${testVar}`);
  }

  return await new TestArguments().tabComplete(context);
}

export async function externalRun(context: IExternalRunContext): Promise<number> {
  const args = new TestArguments().parse(context.args).positional.strings;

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
