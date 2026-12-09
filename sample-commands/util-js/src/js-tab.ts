/**
 * The same functionality as js-test but using Options and tabComplete.
 */

import type {
  IJavaScriptRunContext,
  IJavaScriptTabCompleteContext,
  ITabCompleteResult
} from '@jupyterlite/cockle';
import {
  CommandArguments,
  delay,
  ExitCode,
  PositionalArguments,
  PosixSignal,
  Termios
} from '@jupyterlite/cockle';

class TestArguments extends CommandArguments {
  positional = new PositionalArguments({
    tabComplete: async (context: IJavaScriptTabCompleteContext) => ({
      possibles: [
        'color',
        'environment',
        'exitCode',
        'name',
        'onsignal',
        'readfile',
        'shellId',
        'size',
        'sleep',
        'stderr',
        'stdin',
        'stdinchar',
        'stdout',
        'throw',
        'writefile'
      ]
    })
  });
}

export async function run(context: IJavaScriptRunContext): Promise<number> {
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
    context.environment.set('TEST_JS_VAR', '123');
    context.environment.delete('TEST_JS_VAR2');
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
        // r,g,b in range 0 to 255 inclusive.
        const r = (i + 1) * 8 - 1;
        const g = 128;
        const b = (j + 1) * 16 - 1;
        if (useColor) {
          line += `\x1b[38;2;${r};${g};${b}m`; // RGB color.
        }
        line += String.fromCharCode(65 + i);
        if (useColor) {
          line += '\x1b[1;0m'; // Reset color.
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

  if (args.includes('readfile')) {
    // Read from file and echo content to stdout.
    const { FS } = context.fileSystem;
    const filename = 'readfile.txt';
    try {
      // Exception thrown here will be handled by JavaScriptCommandRunner, but can provide more
      // precise error information here.
      const content = FS.readFile(filename, { encoding: 'utf8' });
      context.stdout.write(content);
    } catch {
      context.stderr.write(`Unable to open file ${filename} for reading`);
      return ExitCode.GENERAL_ERROR;
    }
  }

  if (args.includes('writefile')) {
    const { FS } = context.fileSystem;
    const filename = 'writefile.txt';
    try {
      // Exception thrown here will be handled by JavaScriptCommandRunner, but can provide more
      // precise error information here.
      FS.writeFile(filename, 'File written by js-tab');
    } catch {
      context.stderr.write(`Unable to open file ${filename} for writing`);
      return ExitCode.GENERAL_ERROR;
    }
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
    throw new Error(`This is an error thrown by javascript command ${context.name}`);
  }

  if (args.includes('exitCode')) {
    return ExitCode.GENERAL_ERROR;
  }
  return ExitCode.SUCCESS;
}

export async function tabComplete(
  context: IJavaScriptTabCompleteContext
): Promise<ITabCompleteResult> {
  const { environment, fileSystem, name } = context;

  // Used to test that the environment is available.
  const testVar = environment.get('TEST_TAB_VAR');
  if (testVar !== undefined) {
    console.log(`${name} TEST_TAB_VAR=${testVar}`);
  }

  // Used to test that the file system is available.
  const testDir = environment.get('TEST_TAB_DIR');
  if (testDir !== undefined) {
    console.log(`${name} TEST_TAB_DIR=${fileSystem.FS.readdir(testDir).join(' ')}`);
  }

  return await new TestArguments().tabComplete(context);
}
