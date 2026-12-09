import { expect } from '@playwright/test';
import {
  describeCoiAndNonCoi,
  sequenceOfLetters,
  shellInputsSimple,
  shellInputsSimpleN,
  shellLineComplex,
  shellLineComplexN,
  shellLineSimple,
  shellLineSimpleN,
  test
} from './utils';
import { DEFAULT_USER } from '../../src/environment';
import { keys } from '../serve/keys';

describeCoiAndNonCoi('Shell', () => {
  test.describe('run command', () => {
    test('should run ls command', async ({ page }) => {
      expect(await shellLineSimple(page, 'ls')).toMatch(/^ls\r\ndirA {2}file1 {2}file2\r\n/);
    });

    test('should run ls command with leading whitespace', async ({ page }) => {
      expect(await shellLineSimple(page, '   ls')).toMatch(/^ {3}ls\r\ndirA {2}file1 {2}file2\r\n/);
    });

    test('should stdout redirect to file', async ({ page }) => {
      const output = await shellLineSimpleN(page, [
        'echo Hello > out',
        'cat out',
        'wc out',
        'echo Goodbye >> out',
        'cat out',
        'wc out'
      ]);
      expect(output[1]).toMatch('\r\nHello\r\n');
      expect(output[2]).toMatch('\r\n1 1 6 out\r\n');
      expect(output[4]).toMatch('\r\nHello\r\nGoodbye\r\n');
      expect(output[5]).toMatch('\r\n 2  2 14 out\r\n');
    });

    test('should stdout redirect to file without ansi escapes', async ({ page }) => {
      // grep to terminal is colored
      const output_direct = await shellLineSimple(page, 'grep of file1', { color: true });
      const start = '\x1B[01;31m\x1B[K'; // TODO: don't use magic strings here
      const end = '\x1B[m\x1B[K';
      expect(output_direct).toMatch(`\r\nContents ${start}of${end} the file\r\n`);

      // grep to file is not colored
      const output_file = await shellLineSimpleN(page, ['grep of file1 > output', 'cat output'], {
        color: false
      });
      expect(output_file[1]).toMatch(/^cat output\r\nContents of the file\r\n/);
    });

    test('should stderr redirect to file', async ({ page }) => {
      const output = await shellLineSimpleN(page, [
        'ls unknown > out 2> err',
        'cat err',
        'ls xyz 2>> err',
        'cat err'
      ]);

      expect(output[1]).toMatch("\r\nls: cannot access 'unknown': No such file or directory\r\n");
      expect(output[3]).toMatch(
        "\r\nls: cannot access 'unknown': No such file or directory\r\nls: cannot access 'xyz': No such file or directory\r\n"
      );
    });

    test('should redirect stderr to stdout', async ({ page }) => {
      const output = await shellLineSimpleN(page, ['ls unknown 2>&1', 'ls file1 unknown 2>&1']);
      expect(output[0]).toMatch("\r\nls: cannot access 'unknown': No such file or directory\r\n");
      expect(output[1]).toContain('file1');
      expect(output[1]).toContain("ls: cannot access 'unknown': No such file or directory");
    });

    test('should redirect stdout and stderr to the same file', async ({ page }) => {
      const output = await shellLineSimpleN(page, ['ls file1 unknown > out 2>&1', 'cat out']);
      expect(output[1]).toMatch(/^cat out\r\n/);
      expect(output[1]).toContain('file1');
      expect(output[1]).toContain("ls: cannot access 'unknown': No such file or directory");
    });

    test('should redirect stderr to stdout of a pipe', async ({ page }) => {
      const output = await shellLineSimple(page, 'ls unknown 2>&1 | sed s/unknown/here/');
      expect(output).toMatch("\r\nls: cannot access 'here': No such file or directory\r\n");
    });

    test('should report redirect to an unsupported file descriptor', async ({ page }) => {
      const output = await shellLineSimple(page, 'ls unknown 2>&3');
      expect(output).toContain("Redirect '2>&3' is not supported");
    });

    test('should redirect stdout to stderr', async ({ page }) => {
      const output = await shellLineSimpleN(page, ['echo Hello > out 1>&2', 'cat out']);
      // 'Hello' went to the terminal (after the typed line's own echo), not into the file.
      expect(output[0]).toMatch(/\r\nHello\r\n/);
      expect(output[1]).not.toContain('Hello');
    });

    test('should apply file descriptor redirects from left to right', async ({ page }) => {
      // '2>&1' duplicates the stdout in force at that point, so the file redirect that follows it
      // must not capture stderr.
      const output = await shellLineSimpleN(page, ['ls file1 unknown 2>&1 > out', 'cat out']);
      expect(output[0]).toContain("ls: cannot access 'unknown'");
      expect(output[1]).toContain('file1');
      expect(output[1]).not.toContain("cannot access 'unknown'");
    });

    test('should redirect stdout to file using file descriptor 1', async ({ page }) => {
      const output = await shellLineSimpleN(page, [
        'echo Hello 1> out',
        'echo Goodbye 1>> out',
        'cat out'
      ]);
      expect(output[2]).toMatch(/\r\nHello\r\nGoodbye\r\n/);
    });

    test('should redirect stdout and stderr with &> and >&', async ({ page }) => {
      const output = await shellLineSimpleN(page, ['ls file1 unknown &> out', 'cat out']);
      expect(output[1]).toContain('file1');
      expect(output[1]).toContain("ls: cannot access 'unknown'");
      const output2 = await shellLineSimpleN(page, ['echo Hello >& out2', 'cat out2']);
      expect(output2[1]).toMatch(/\r\nHello\r\n/);
    });

    test('should append stdout and stderr with &>>', async ({ page }) => {
      const output = await shellLineSimpleN(page, [
        'echo One &> out',
        'echo Two &>> out',
        'cat out'
      ]);
      expect(output[2]).toMatch(/\r\nOne\r\nTwo\r\n/);
    });

    test('should treat >| like >', async ({ page }) => {
      const output = await shellLineSimpleN(page, ['echo Hello >| out', 'cat out']);
      expect(output[1]).toMatch(/\r\nHello\r\n/);
    });

    test('should redirect stdin from a here string', async ({ page }) => {
      expect(await shellLineSimple(page, 'cat <<< hello')).toMatch(/\r\nhello\r\n/);
    });

    test('should create and read a file with <>', async ({ page }) => {
      const output = await shellLineSimpleN(page, ['cat <> newfile', 'ls newfile']);
      expect(output[1]).toMatch(/\r\nnewfile\r\n/);
    });

    test('should discard output of a closed file descriptor', async ({ page }) => {
      const output = await shellLineSimple(page, 'ls unknown 2>&-');
      expect(output).toMatch(/ls unknown 2>&-\r\n/);
      expect(output).not.toContain('cannot access');
    });

    test('should read nothing from closed stdin', async ({ page }) => {
      const output = await shellLineSimpleN(page, ['cat <&-', 'echo after']);
      expect(output[1]).toContain('after');
    });

    test('should move a file descriptor', async ({ page }) => {
      const output = await shellLineSimpleN(page, ['ls file1 unknown 2>&1- > out', 'cat out']);
      // stderr was duplicated onto the terminal before stdout was redirected, and stdout is closed.
      expect(output[0]).toContain("ls: cannot access 'unknown'");
      expect(output[1]).not.toContain('unknown');
    });

    test('should report an unsupported file descriptor', async ({ page }) => {
      const output = await shellLineSimple(page, 'echo hi 21> out');
      expect(output).toContain("Redirect '21>' to file descriptor 21 is not supported");
    });

    test('should report a redirect of a file descriptor for output', async ({ page }) => {
      const output = await shellLineSimple(page, 'echo hi 0> out');
      expect(output).toContain("Redirect '0>' to file descriptor 0 is not supported");
    });

    test('should redirect between and around arguments', async ({ page }) => {
      const output = await shellLineSimpleN(page, ['echo a > out b', 'cat out']);
      expect(output[1]).toMatch(/\r\na b\r\n/);
    });

    test('should redirect before the command name', async ({ page }) => {
      const output = await shellLineSimpleN(page, ['> out echo hi', 'cat out']);
      expect(output[1]).toMatch(/\r\nhi\r\n/);
    });

    test('should support a command of redirections alone', async ({ page }) => {
      const output = await shellLineSimpleN(page, ['> out', 'cat out', 'ls out']);
      expect(output[2]).toMatch(/\r\nout\r\n/); // created, and still empty
      const exitCode = await page.evaluate(async () => {
        const { shell } = await globalThis.cockle.shellSetupSimple();
        await shell.inputLine('> out2');
        return await shell.exitCode();
      });
      expect(exitCode).toEqual(0);
    });

    test('should stdin redirect from file', async ({ page }) => {
      expect(await shellLineSimple(page, 'wc < file2')).toMatch('      1       5      27\r\n');
    });

    test('should report a missing directory of an output redirect', async ({ page }) => {
      const output = await page.evaluate(async () => {
        const { output, shell } = await globalThis.cockle.shellSetupSimple();
        await shell.inputLine('echo hi > nodir/out');
        return [output.text, await shell.exitCode()];
      });
      expect(output[0]).toContain('nodir/out: No such file or directory');
      expect(output[1]).toBe(1);
    });

    test('should not run a command if an output redirect fails', async ({ page }) => {
      const output = await page.evaluate(async () => {
        const { output, shell } = await globalThis.cockle.shellSetupSimple();
        await shell.inputLine('mkdir newdir > nodir/out');
        const ret = [output.textAndClear(), await shell.exitCode()];
        await shell.inputLine('ls newdir');
        return ret.concat([output.text, await shell.exitCode()]);
      });
      expect(output[0]).toContain('nodir/out: No such file or directory');
      expect(output[1]).toBe(1);
      expect(output[2]).toContain("cannot access 'newdir'");
      expect(output[3]).toBe(2);
    });

    test('should set exit code if an output redirect fails', async ({ page }) => {
      const output = await page.evaluate(async () => {
        const { output, shell } = await globalThis.cockle.shellSetupSimple();
        await shell.inputLine('echo hi > nodir/out');
        return [output.text, await shell.exitCode()];
      });
      expect(output[0]).toContain('nodir/out: No such file or directory');
      expect(output[1]).toBe(1);
    });

    test('should report an output redirect to a directory', async ({ page }) => {
      const output = await page.evaluate(async () => {
        const { output, shell } = await globalThis.cockle.shellSetupSimple();
        await shell.inputLine('echo hi > dirA');
        return [output.text, await shell.exitCode()];
      });
      expect(output[0]).toContain('dirA: Is a directory');
      expect(output[1]).toBe(1);
    });

    test('should report an output redirect through a file', async ({ page }) => {
      const output = await page.evaluate(async () => {
        const { output, shell } = await globalThis.cockle.shellSetupSimple();
        await shell.inputLine('echo hi > file1/out');
        return [output.text, await shell.exitCode()];
      });
      expect(output[0]).toContain('file1/out: Not a directory');
      expect(output[1]).toBe(1);
    });

    test('should report the expanded target of a failed output redirect', async ({ page }) => {
      const output = await page.evaluate(async () => {
        const { output, shell } = await globalThis.cockle.shellSetupSimple();
        await shell.inputLine('D=nodir');
        const ret = [output.textAndClear(), await shell.exitCode()];
        await shell.inputLine('echo hi > $D/out');
        return ret.concat([output.text, await shell.exitCode()]);
      });
      expect(output[1]).toBe(0);
      expect(output[2]).toContain('nodir/out: No such file or directory');
      expect(output[2]).not.toContain('$D/out:');
      expect(output[3]).toBe(1);
    });

    test('should not apply later redirects if an output redirect fails', async ({ page }) => {
      const output = await page.evaluate(async () => {
        const { output, shell } = await globalThis.cockle.shellSetupSimple();
        await shell.inputLine('echo hi > nodir/out > later');
        const ret = [output.textAndClear(), await shell.exitCode()];
        await shell.inputLine('ls later');
        return ret.concat([output.text, await shell.exitCode()]);
      });
      expect(output[0]).toContain('nodir/out: No such file or directory');
      expect(output[1]).toBe(1);
      expect(output[2]).toContain("cannot access 'later'");
      expect(output[3]).toBe(2);
    });

    test('should report a missing file of an input redirect', async ({ page }) => {
      const output = await page.evaluate(async () => {
        const { output, shell } = await globalThis.cockle.shellSetupSimple();
        await shell.inputLine('cat < missing');
        return [output.text, await shell.exitCode()];
      });
      expect(output[0]).toContain('missing: No such file or directory');
      expect(output[1]).toBe(1);
    });

    test('should report an input redirect through a file', async ({ page }) => {
      const output = await page.evaluate(async () => {
        const { output, shell } = await globalThis.cockle.shellSetupSimple();
        await shell.inputLine('cat < file1/x');
        return [output.text, await shell.exitCode()];
      });
      expect(output[0]).toContain('file1/x: Not a directory');
      expect(output[1]).toBe(1);
    });

    test('should report a missing directory of a <> redirect', async ({ page }) => {
      const output = await page.evaluate(async () => {
        const { output, shell } = await globalThis.cockle.shellSetupSimple();
        await shell.inputLine('cat <> nodir/new');
        return [output.text, await shell.exitCode()];
      });
      expect(output[0]).toContain('nodir/new: No such file or directory');
      expect(output[1]).toBe(1);
    });

    test('should report a <> redirect to a directory', async ({ page }) => {
      const output = await page.evaluate(async () => {
        const { output, shell } = await globalThis.cockle.shellSetupSimple();
        await shell.inputLine('cat <> dirA');
        return [output.text, await shell.exitCode()];
      });
      expect(output[0]).toContain('dirA: Is a directory');
      expect(output[1]).toBe(1);
    });

    test('should support pipe', async ({ page }) => {
      const output = await shellLineSimpleN(page, ['ls -1|sort -r', 'ls -1|sort -r|uniq -c']);
      expect(output[0]).toMatch('\r\nfile2\r\nfile1\r\ndirA\r\n');
      expect(output[1]).toMatch('\r\n      1 file2\r\n      1 file1\r\n      1 dirA\r\n');
    });

    test('should support large file', async ({ page }) => {
      const output = await shellLineSimpleN(page, ['seq 20000 > a.txt', 'cat a.txt | wc']);
      expect(output[1]).toMatch('\r\n  20000   20000  108894\r\n');
    });

    test('should support quotes', async ({ page }) => {
      const output = await shellLineSimple(page, 'echo "Hello    x;   yz"');
      expect(output).toMatch('\r\nHello    x;   yz\r\n');
    });

    test('should set IShell.exitCode', async ({ page }) => {
      const exitCodes = await page.evaluate(async cmdName => {
        const { shell } = await globalThis.cockle.shellSetupSimple();
        await shell.inputLine('ls file1');
        const exitCode0 = await shell.exitCode();
        await shell.inputLine('ls unknown');
        const exitCode1 = await shell.exitCode();
        return [exitCode0, exitCode1];
      });
      expect(exitCodes).toEqual([0, 2]);
    });

    test('pipe should set IShell.exitCode', async ({ page }) => {
      const output = await page.evaluate(async cmdName => {
        const { output, shell } = await globalThis.cockle.shellSetupSimple();
        await shell.inputLine('cat file2 | wc');
        const ret = [output.textAndClear(), await shell.exitCode()];
        await shell.inputLine('cat unknown | wc');
        return ret.concat([output.textAndClear(), await shell.exitCode()]);
      });
      expect(output[0]).toMatch('\r\n      1       5      27\r\n');
      expect(output[1]).toBe(0);
      expect(output[2]).toMatch('\r\ncat: unknown: No such file or directory\r\n');
      expect(output[3]).toBe(0);
    });

    test('should set $? (exit code)', async ({ page }) => {
      const output = await shellLineSimpleN(page, [
        // WASM command success.
        'ls unknown',
        'echo $?',
        // WASM command error.
        'ls file2',
        'echo $?',
        // Built-in command success.
        'cd unknown',
        'echo $?',
        // Built-in command error.
        'cd dirA',
        'echo $?',
        // Parse error.
        'ls >>',
        'echo $?',
        // Command does not exist.
        'abcde',
        'echo $?',
        // Multiple commands success.
        'echo Hello; pwd',
        'echo $?',
        // Multiple commands failure.
        'cd a b; pwd',
        'echo $?',
        // True and false commands
        'true',
        'echo $?',
        'false',
        'echo $?'
      ]);
      expect(output[1]).toMatch('\r\n2\r\n');
      expect(output[3]).toMatch('\r\n0\r\n');
      expect(output[5]).toMatch('\r\n1\r\n');
      expect(output[7]).toMatch('\r\n0\r\n');
      expect(output[9]).toMatch('\r\n1\r\n');
      expect(output[11]).toMatch('\r\n127\r\n');
      expect(output[12]).toMatch('\r\nHello\r\n/drive/dirA\r\n');
      expect(output[13]).toMatch('\r\n0\r\n');
      expect(output[14]).toMatch(/Error: cd: too many arguments/);
      expect(output[15]).toMatch('\r\n1\r\n');
      expect(output[17]).toMatch('\r\n0\r\n');
      expect(output[19]).toMatch('\r\n1\r\n');
    });

    test('should run the command after && when the first command succeeds', async ({ page }) => {
      const output = await shellLineSimpleN(page, ['true && echo right > out', 'cat out']);
      expect(output[1]).toMatch(/^cat out\r\nright\r\n/);
    });

    test('should skip the command after && when the first command fails', async ({ page }) => {
      const output = await shellLineSimpleN(page, [
        'false && echo wrong > out',
        'echo $?',
        'cat out'
      ]);
      // The second command is not run, so the exit code stays 1 and the file is not created.
      expect(output[1]).toMatch('\r\n1\r\n');
      expect(output[2]).toContain('cat: out: No such file or directory');
    });

    test('should run the command after || when the first command fails', async ({ page }) => {
      const output = await shellLineSimpleN(page, ['ls unknown || echo recovered', 'echo $?']);
      expect(output[0]).toContain("ls: cannot access 'unknown': No such file or directory");
      expect(output[0]).toMatch('\r\nrecovered\r\n');
      expect(output[1]).toMatch('\r\n0\r\n');
    });

    test('should skip the command after || when the first command succeeds', async ({ page }) => {
      const output = await shellLineSimpleN(page, [
        'true || echo wrong > out',
        'echo $?',
        'cat out'
      ]);
      expect(output[1]).toMatch('\r\n0\r\n');
      expect(output[2]).toContain('cat: out: No such file or directory');
    });

    test('should support || true to ignore a failure', async ({ page }) => {
      const output = await shellLineSimpleN(page, ['ls unknown || true', 'echo $?']);
      expect(output[0]).toContain("ls: cannot access 'unknown': No such file or directory");
      expect(output[1]).toMatch('\r\n0\r\n');
    });

    test('should apply && and || from left to right', async ({ page }) => {
      const output = await shellLineSimpleN(page, [
        // (true || echo alpha) && echo beta: only beta is run.
        'true || echo alpha && echo beta > out',
        'cat out',
        // (false && echo alpha) || echo beta: only beta is run.
        'false && echo alpha || echo beta > out',
        'cat out'
      ]);
      expect(output[1]).toMatch(/^cat out\r\nbeta\r\n/);
      expect(output[1]).not.toContain('alpha');
      expect(output[3]).toMatch(/^cat out\r\nbeta\r\n/);
      expect(output[3]).not.toContain('alpha');
    });

    test('should support unicode', async ({ page }) => {
      const output = await shellLineSimple(page, 'echo 🚀');
      expect(output).toMatch(/^echo 🚀\r\n🚀\r\n/);
    });

    test('should support unicode in pipe', async ({ page }) => {
      const output = await shellLineSimple(page, "echo 'héllo 🎉' | cat");
      expect(output).toMatch(/^echo 'héllo 🎉' \| cat\r\nhéllo 🎉\r\n/);
    });

    test('should support unicode in redirected input', async ({ page }) => {
      const output = await shellLineSimpleN(page, [
        "echo 'héllo 🎉' > unicode.txt",
        'cat < unicode.txt'
      ]);
      expect(output[1]).toMatch(/^cat < unicode\.txt\r\nhéllo 🎉\r\n/);
    });

    test('should support unicode input larger than the read chunk', async ({ page }) => {
      // Place a surrogate pair across a read boundary (chunks of 8192 code units) to check that
      // both halves are joined before conversion to UTF-8. The expected byte count is
      // 8191 + 4 + 64*2 + 1 = 8324 bytes.
      const content = 'a'.repeat(8191) + '🎉' + 'é'.repeat(64) + '\n';
      const options = { initialFiles: { 'big.txt': content } };
      const output = await shellLineSimpleN(
        page,
        ['wc -c big.txt', 'cat big.txt | wc -c', 'cat < big.txt | wc -c'],
        options
      );
      expect(output[0]).toMatch(/^wc -c big\.txt\r\n8324 big\.txt\r\n/);
      expect(output[1]).toMatch(/^cat big\.txt \| wc -c\r\n8324\r\n/);
      expect(output[2]).toMatch(/^cat < big\.txt \| wc -c\r\n8324\r\n/);
    });

    test('should emit commandStateChanged signals', async ({ page }) => {
      const output = await page.evaluate(async () => {
        const { commandStateChanged, shell } = await globalThis.cockle.shellSetupEmpty({
          wantCommandStateChanged: true
        });
        await shell.inputLine('which ls'); // Built-in command.
        const exitCode0 = await shell.exitCode();

        await shell.inputLine('pwd'); // Successful wasm command.
        const exitCode1 = await shell.exitCode();

        await shell.inputLine('ls xyz'); // Failed wasm command.
        const exitCode2 = await shell.exitCode();

        return { exitCodes: [exitCode0, exitCode1, exitCode2], commandStateChanged };
      });
      expect(output.exitCodes).toEqual([0, 0, 2]);

      const csc = output.commandStateChanged;
      expect(csc).toHaveLength(9);

      expect(csc[0]).toEqual({ commandId: 0, state: 'loading', name: 'which', args: ['ls'] });
      expect(csc[1]).toEqual({ commandId: 0, state: 'running' });
      expect(csc[2]).toEqual({ commandId: 0, state: 'finished', exitCode: 0 });

      expect(csc[3]).toEqual({ commandId: 1, state: 'loading', name: 'pwd', args: [] });
      expect(csc[4]).toEqual({ commandId: 1, state: 'running' });
      expect(csc[5]).toEqual({ commandId: 1, state: 'finished', exitCode: 0 });

      expect(csc[6]).toEqual({
        commandId: 2,
        state: 'loading',
        name: 'ls',
        args: ['--color=auto', 'xyz']
      });
      expect(csc[7]).toEqual({ commandId: 2, state: 'running' });
      expect(csc[8]).toEqual({ commandId: 2, state: 'finished', exitCode: 2 });
    });

    test('should emit finished commandStateChanged signal if builtin command throws', async ({
      page
    }) => {
      const output = await page.evaluate(async () => {
        const { commandStateChanged, shell } = await globalThis.cockle.shellSetupEmpty({
          wantCommandStateChanged: true
        });
        await shell.inputLine('cd a b'); // Throws GeneralError.
        const exitCode0 = await shell.exitCode();

        await shell.inputLine('which ls'); // Subsequent command is unaffected.
        const exitCode1 = await shell.exitCode();

        return { exitCodes: [exitCode0, exitCode1], commandStateChanged };
      });
      expect(output.exitCodes).toEqual([1, 0]);

      const csc = output.commandStateChanged;
      expect(csc).toHaveLength(6);

      expect(csc[0]).toEqual({ commandId: 0, state: 'loading', name: 'cd', args: ['a', 'b'] });
      expect(csc[1]).toEqual({ commandId: 0, state: 'running' });
      expect(csc[2]).toEqual({ commandId: 0, state: 'finished', exitCode: 1 });

      expect(csc[3]).toEqual({ commandId: 1, state: 'loading', name: 'which', args: ['ls'] });
      expect(csc[4]).toEqual({ commandId: 1, state: 'running' });
      expect(csc[5]).toEqual({ commandId: 1, state: 'finished', exitCode: 0 });
    });

    test('should emit finished commandStateChanged signal if external command throws', async ({
      page
    }) => {
      const output = await page.evaluate(async () => {
        const externalCommands = [
          {
            name: 'external-throw',
            command: async () => {
              throw new Error('external-throw error');
            }
          }
        ];
        const { commandStateChanged, shell } = await globalThis.cockle.shellSetupEmpty({
          externalCommands,
          wantCommandStateChanged: true
        });
        await shell.inputLine('external-throw');
        const exitCode = await shell.exitCode();
        return { exitCode, commandStateChanged };
      });
      expect(output.exitCode).toEqual(126);

      const csc = output.commandStateChanged;
      expect(csc).toHaveLength(3);

      expect(csc[0]).toEqual({ commandId: 0, state: 'loading', name: 'external-throw', args: [] });
      expect(csc[1]).toEqual({ commandId: 0, state: 'running' });
      expect(csc[2]).toEqual({ commandId: 0, state: 'finished', exitCode: 126 });
    });
  });

  test.describe('multiline input', () => {
    test('should continue a command ending with a backslash', async ({ page }) => {
      const output = await shellLineSimpleN(page, ['echo hello \\', 'world']);
      expect(output[0]).toMatch('> ');
      expect(output[1]).toMatch('\r\nhello world\r\n');
    });

    test('should continue a command with an open quote', async ({ page }) => {
      const output = await shellLineSimpleN(page, ['echo "hello', 'world"']);
      expect(output[0]).toMatch('> ');
      expect(output[1]).toMatch('\r\nhello\r\nworld\r\n');
    });

    test('should continue a command ending with a pipe', async ({ page }) => {
      const output = await shellLineSimpleN(page, ['ls file1 |', 'cat']);
      expect(output[0]).toMatch('> ');
      expect(output[1]).toMatch('\r\nfile1\r\n');
    });

    test('should continue a command ending with a conditional operator', async ({ page }) => {
      const output = await shellLineSimpleN(page, ['ls file1 &&', 'echo done']);
      expect(output[0]).toMatch('> ');
      expect(output[1]).toMatch('\r\nfile1\r\n');
      expect(output[1]).toMatch('\r\ndone\r\n');
    });

    test('should support here documents', async ({ page }) => {
      const output = await shellLineSimpleN(page, [
        'cat <<EOF',
        'Hello',
        'World',
        'EOF',
        'cat <<EOF > heredoc.txt',
        'A file',
        'EOF',
        'cat heredoc.txt'
      ]);
      expect(output[0]).toMatch('> ');
      expect(output[3]).toMatch('\r\nHello\r\nWorld\r\n');
      expect(output[7]).toMatch('\r\nA file\r\n');
    });

    test('should run pasted multi-line input', async ({ page }) => {
      const output = await page.evaluate(async () => {
        const { output, shell } = await globalThis.cockle.shellSetupEmpty();
        await shell.input('echo one\necho two\r');
        await globalThis.cockle.delay();
        return output.textAndClear();
      });
      expect(output).toMatch('\r\none\r\n');
      expect(output).toMatch('\r\ntwo\r\n');
    });
  });

  test.describe('ctrl-c', () => {
    test('should discard the current input line', async ({ page }) => {
      const output = await shellInputsSimpleN(page, [['abc'], ['\x03'], ['echo ok\r']]);
      expect(output[1]).toMatch('^C');
      expect(output[1]).toMatch('/drive$ ');
      expect(output[2]).toMatch('\r\nok\r\n');
    });

    test('should cancel a multi-line command', async ({ page }) => {
      const output = await shellInputsSimpleN(page, [
        ['echo hello \\\r'],
        ['\x03'],
        ['echo done\r']
      ]);
      expect(output[0]).toMatch('> ');
      expect(output[1]).toMatch('^C');
      expect(output[1]).toMatch('/drive$ ');
      expect(output[2]).toMatch('\r\ndone\r\n');
    });
  });

  test.describe('ctrl-d', () => {
    test('should exit the shell if the command line is empty', async ({ page }) => {
      const output = await page.evaluate(async () => {
        const { output, shell } = await globalThis.cockle.shellSetupEmpty();
        const disposed = new Promise<void>(resolve => shell.disposed.connect(() => resolve()));
        // Do not await the input as the web worker may be terminated before it returns.
        shell.input(globalThis.cockle.keys.EOT);
        await disposed;
        return { isDisposed: shell.isDisposed, text: output.text };
      });
      expect(output.isDisposed).toBeTruthy();
      expect(output.text).toMatch(/exit\r\n$/);
    });

    test('should not exit the shell if the command line is not empty', async ({ page }) => {
      const output = await shellInputsSimpleN(page, [['echo ok', keys.EOT], ['\r']]);
      expect(output[0]).toEqual('echo ok');
      expect(output[1]).toMatch('\r\nok\r\n');
    });
  });

  test.describe('prompt expansion', () => {
    test('should expand PS1 on every use', async ({ page }) => {
      const output = await page.evaluate(async () => {
        const { delay, shellSetupSimple } = globalThis.cockle;
        const { shell, output } = await shellSetupSimple({ environment: { PS1: '[$PWD]$ ' } });
        await shell.inputLine('');
        await delay(10);
        const ret0 = output.textAndClear();
        await shell.inputLine('cd dirA');
        await delay(10);
        await shell.inputLine('');
        await delay(10);
        return [ret0, output.textAndClear()];
      });
      expect(output[0]).toMatch('[/drive]$ '); // Prompt of the first line.
      expect(output[1]).toMatch('\r\n[/drive/dirA]$ '); // Recomputed after cd.
    });

    test('should expand an unknown prompt variable to an empty string', async ({ page }) => {
      const output = await page.evaluate(async () => {
        const { delay, shellSetupEmpty } = globalThis.cockle;
        const { shell, output } = await shellSetupEmpty({ environment: { PS1: 'p$NOT_SET: ' } });
        await shell.inputLine('');
        await delay(10);
        return output.text;
      });
      expect(output).toMatch('p: ');
    });
  });

  test.describe('echo input', () => {
    test('should echo input up to \\r', async ({ page }) => {
      expect(await shellInputsSimple(page, ['l', 's', ' ', '-', 'a', 'l'])).toEqual('ls -al');
    });

    test('should echo input and run ls command after \\r', async ({ page }) => {
      expect(await shellInputsSimple(page, ['l', 's', '\r'])).toMatch(
        /^ls\r\ndirA {2}file1 {2}file2\r\n/
      );
    });
  });

  test.describe('setSize', () => {
    test('should set terminal size', async ({ page }) => {
      const output = await page.evaluate(async () => {
        const { output, shell } = await globalThis.cockle.shellSetupEmpty();
        const ret: string[] = [];
        await shell.setSize({ rows: 10, columns: 44 });
        await shell.inputLine('stty size');
        ret.push(output.textAndClear());

        await shell.setSize({ rows: 12, columns: 45 });
        await shell.inputLine('stty size');
        ret.push(output.textAndClear());

        await shell.setSize({ rows: 14, columns: 46 });
        await shell.inputLine('stty size');
        ret.push(output.textAndClear());
        return ret;
      });
      expect(output[0]).toMatch('\r\n10 44\r\n');
      expect(output[1]).toMatch('\r\n12 45\r\n');
      expect(output[2]).toMatch('\r\n14 46\r\n');
    });
  });

  test.describe('command line editing', () => {
    const { backspace, ctrlL, delete_, end, enter, home, leftArrow, next, prev, rightArrow } = keys;

    // We can't explicitly check the cursor position without performing a visual test or decoding
    // the ANSI escape sequences, so here we use an echo command that will write to stdout and
    // insert an easily identified character at the cursor location.
    test('should delete forward and backward', async ({ page }) => {
      const common = ['e', 'c', 'h', 'o', ' ', 'A', 'B', 'C', 'D'];
      const output = await shellInputsSimpleN(page, [
        [...common, leftArrow, leftArrow, backspace, enter],
        [...common, leftArrow, leftArrow, delete_, enter]
      ]);
      expect(output[0]).toMatch(/\r\nACD\r\n/);
      expect(output[1]).toMatch(/\r\nABD\r\n/);
    });

    test('should support home and end', async ({ page }) => {
      const common = ['c', 'h', 'o', ' ', 'A', 'B', 'C'];
      const output = await shellInputsSimpleN(page, [
        [...common, leftArrow, leftArrow, home, 'e', enter],
        ['e', ...common, leftArrow, leftArrow, end, 'D', enter]
      ]);
      expect(output[0]).toMatch(/\r\nABC\r\n/);
      expect(output[1]).toMatch(/\r\nABCD\r\n/);
    });

    test('should support prev word', async ({ page }) => {
      const common = ['e', 'c', 'h', 'o', ' ', 'A', 'B', ' ', ' ', 'C', 'D'];
      const output = await shellInputsSimpleN(page, [
        [...common, prev, 'Z', enter],
        [...common, prev, prev, 'Y', enter]
      ]);
      expect(output[0]).toMatch(/\r\nAB ZCD\r\n/);
      expect(output[1]).toMatch(/\r\nYAB CD\r\n/);
    });

    test('should support next word', async ({ page }) => {
      const common = ['e', 'c', 'h', 'o', ' ', 'A', 'B', ' ', ' ', 'C', 'D'];
      const output = await shellInputsSimpleN(page, [
        [...common, home, next, next, 'Z', enter],
        [...common, home, next, next, next, 'Y', enter]
      ]);
      expect(output[0]).toMatch(/\r\nABZ CD\r\n/);
      expect(output[1]).toMatch(/\r\nAB CDY\r\n/);
    });

    test('should support paste of multiple characters at a time', async ({ page }) => {
      const output = await shellInputsSimpleN(page, [
        ['echo abcdef', enter],
        ['echo abcdef', leftArrow, leftArrow, leftArrow, 'Z', enter],
        ['echo abcdef', leftArrow, rightArrow, rightArrow, rightArrow, 'Z', enter],
        ['xyz', leftArrow, leftArrow, leftArrow, leftArrow, 'echo ', enter],
        ['xyz', leftArrow, leftArrow, leftArrow, leftArrow, leftArrow, leftArrow, 'echo ', enter]
      ]);
      expect(output[0]).toMatch(/\r\nabcdef\r\n/);
      expect(output[1]).toMatch(/\r\nabcZdef\r\n/);
      expect(output[2]).toMatch(/\r\nabcdefZ\r\n/);
      expect(output[3]).toMatch(/\r\nxyz\r\n/);
      expect(output[4]).toMatch(/\r\nxyz\r\n/);
    });

    test('should edit an emoji as a whole', async ({ page }) => {
      const output = await shellInputsSimpleN(page, [
        ['echo 🚀', enter],
        ['echo 🚀🚀', backspace, enter],
        ['echo A🚀B', leftArrow, leftArrow, 'Z', enter],
        ['echo A🚀B', leftArrow, leftArrow, delete_, enter],
        ['echo A🚀B', leftArrow, leftArrow, rightArrow, 'Z', enter],
        ['cho 🚀B', leftArrow, home, 'e', end, 'C', enter],
        ['echo ❤️X', leftArrow, backspace, enter]
      ]);
      expect(output[0]).toMatch(/\r\n🚀\r\n/);
      expect(output[1]).toMatch(/\r\n🚀\r\n/);
      expect(output[2]).toMatch(/\r\nAZ🚀B\r\n/);
      expect(output[3]).toMatch(/\r\nAB\r\n/);
      expect(output[4]).toMatch(/\r\nA🚀ZB\r\n/);
      expect(output[5]).toMatch(/\r\n🚀BC\r\n/);
      expect(output[6]).toMatch(/\r\nX\r\n/);
    });

    test('should move cursor by the width of an emoji', async ({ page }) => {
      const output = await shellInputsSimpleN(page, [
        ['echo 🚀'],
        [leftArrow],
        [rightArrow],
        [backspace]
      ]);
      expect(output[1]).toEqual('\x1b[2D');
      expect(output[2]).toEqual('\x1b[2C');
      expect(output[3]).toEqual('\x1b[2D\x1b[K');
    });

    test('should clear screen and redraw command line on Ctrl-L', async ({ page }) => {
      const output = await shellInputsSimpleN(page, [
        ['echo AB', leftArrow, ctrlL],
        ['C', enter]
      ]);
      expect(output[0]).toEqual('echo AB\x1b[1D\x1b[2J\x1b[3J\x1b[H/drive$ echo AB\x1b[1D');
      expect(output[1]).toMatch(/\r\nACB\r\n/);
    });

    test('should ignore non-printable characters', async ({ page }) => {
      const output = await shellInputsSimpleN(page, [
        ['\x01', 'l', 's', '\x05', enter], // Ctrl-A and Ctrl-E keystrokes
        ['​echo﻿ A‎B', enter], // Pasted zero-width space, BOM, bidi mark
        ['echo A\x80B', enter] // C1 control
      ]);
      expect(output[0]).not.toMatch('command not found');
      expect(output[1]).toMatch(/\r\nAB\r\n/);
      expect(output[2]).toMatch(/\r\nAB\r\n/);
    });

    test('should ignore SS3 escape sequences', async ({ page }) => {
      const output = await shellInputsSimpleN(page, [['echo A\x1bOPB', enter]]); // F1
      expect(output[0]).toMatch(/\r\nAB\r\n/);
    });

    test('should ignore CSI escape sequences with a lowercase final byte', async ({ page }) => {
      const output = await shellInputsSimpleN(page, [['echo A\x1b[?2004hB', enter]]);
      expect(output[0]).toMatch(/\r\nAB\r\n/);
    });

    test('should ignore an incomplete CSI escape sequence', async ({ page }) => {
      const output = await shellInputsSimpleN(page, [['echo AB\x1b[12', enter]]);
      expect(output[0]).toMatch(/\r\nAB\r\n/);
    });
  });

  test.describe('dispose', () => {
    test('should set isDisposed', async ({ page }) => {
      const output = await page.evaluate(async () => {
        const { shell } = await globalThis.cockle.shellSetupEmpty();
        const isDisposed0 = shell.isDisposed;
        shell.dispose();
        const isDisposed1 = shell.isDisposed;
        return { isDisposed0, isDisposed1 };
      });
      expect(output['isDisposed0']).toBeFalsy();
      expect(output['isDisposed1']).toBeTruthy();
    });

    test('should emit signal', async ({ page }) => {
      const output = await page.evaluate(async () => {
        const { shell } = await globalThis.cockle.shellSetupEmpty();
        let signalled = false;
        shell.disposed.connect(() => {
          signalled = true;
        });
        const isDisposed0 = shell.isDisposed;
        shell.dispose();
        const isDisposed1 = shell.isDisposed;
        return { isDisposed0, isDisposed1, signalled };
      });
      expect(output['isDisposed0']).toBeFalsy();
      expect(output['isDisposed1']).toBeTruthy();
      expect(output['signalled']).toBeTruthy();
    });
  });

  test.describe('filename expansion', () => {
    test('should expand * in pwd', async ({ page }) => {
      const output0 = await shellLineComplex(page, 'ls file*');
      expect(output0).toMatch('\r\nfile1.txt  file2.txt\r\n');

      const output1 = await shellLineComplex(page, 'ls *file');
      expect(output1).toMatch('\r\notherfile\r\n');

      const output2 = await shellLineComplex(page, 'ls *file*');
      expect(output2).toMatch('\r\nfile1.txt  file2.txt  otherfile\r\n');
    });

    test('should include directory contents in match', async ({ page }) => {
      const output = await shellLineComplex(page, 'ls *');
      expect(output).toMatch(
        '\r\nfile1.txt  file2.txt  otherfile\r\n\r\ndir:\r\nsubdir	subfile.md  subfile.txt\r\n'
      );
    });

    test('should expand ? in pwd', async ({ page }) => {
      const output0 = await shellLineComplex(page, 'ls file?.txt');
      expect(output0).toMatch('\r\nfile1.txt  file2.txt\r\n');

      const output1 = await shellLineComplex(page, 'ls file2?txt');
      expect(output1).toMatch('\r\nfile2.txt\r\n');
    });

    test('should use original pattern if no matches', async ({ page }) => {
      const output0 = await shellLineComplex(page, 'ls z*');
      expect(output0).toMatch("ls: cannot access 'z*': No such file or directory");

      const output1 = await shellLineComplex(page, 'ls z?');
      expect(output1).toMatch("ls: cannot access 'z?': No such file or directory");
    });

    test('should match special characters', async ({ page }) => {
      const output = await shellLineComplexN(page, ['touch ab+c', 'ls a*', 'ls *+c']);
      expect(output[1]).toMatch('\r\nab+c\r\n');
      expect(output[2]).toMatch('\r\nab+c\r\n');
    });

    test('should expand * in subdirectory', async ({ page }) => {
      const output0 = await shellLineComplex(page, 'ls dir/subf*');
      expect(output0).toMatch(/\r\ndir\/subfile\.md\s+dir\/subfile\.txt\r\n/);
    });

    test('should keep wildcard if no matches', async ({ page }) => {
      const output = await page.evaluate(async () => {
        const { shell, output } = await globalThis.cockle.shellSetupEmpty();
        await shell.inputLine('ls z* y?');
        const ret = [output.textAndClear(), await shell.exitCode()];
        await shell.inputLine('touch afile.txt');
        output.clear();
        await shell.inputLine('ls afile.txt y?');
        ret.push(output.textAndClear(), await shell.exitCode());
        return ret;
      });
      expect(output[0]).toMatch("\r\nls: cannot access 'z*': No such file or directory\r\n");
      expect(output[0]).toMatch("\r\nls: cannot access 'y?': No such file or directory\r\n");
      expect(output[1]).toBe(2);

      expect(output[2]).toMatch("\r\nls: cannot access 'y?': No such file or directory\r\n");
      expect(output[2]).toMatch(/\r\n\s*afile.txt\r\n/);
      expect(output[3]).toBe(2);
    });
  });

  test.describe('synchronous stdin settings', () => {
    test('should report available stdin options', async ({ page, supportsSAB }) => {
      const output = await shellLineSimple(page, 'cockle-config stdin');
      const lines = output.split('\r\n');
      expect(lines.length).toBe(8);
      expect(lines[2]).toEqual('│ synchronous stdin   │ short name │ available │ enabled │');
      if (supportsSAB) {
        expect(lines[4]).toEqual('│ shared array buffer │ sab        │ yes       │ yes     │');
        expect(lines[5]).toEqual('│ service worker      │ sw         │ yes       │         │');
      } else {
        expect(lines[4]).toEqual('│ shared array buffer │ sab        │           │         │');
        expect(lines[5]).toEqual('│ service worker      │ sw         │ yes       │ yes     │');
      }
    });

    test('should support setting use of SW via cockle-config', async ({ page }) => {
      const output = await page.evaluate(async () => {
        const { shellSetupEmpty } = globalThis.cockle;
        const { output, shell } = await shellSetupEmpty();
        await shell.inputLine('cockle-config stdin sw');
        return [await shell.exitCode(), output.text];
      });
      expect(output[0]).toBe(0);
      const lines = output[1].split('\r\n');
      expect(lines.length).toBe(8);
      expect(lines[5]).toEqual('│ service worker      │ sw         │ yes       │ yes     │');
    });
  });

  test.describe('synchronous stdin', () => {
    const stdinOptions = ['sab', 'sw'];
    stdinOptions.forEach(stdinOption => {
      test(`check parameterised stdinOption works for ${stdinOption}`, async ({
        page,
        supportsSAB
      }) => {
        test.skip(stdinOption === 'sab' && !supportsSAB, 'SAB not available');
        const output = await shellLineSimple(page, 'cockle-config stdin', { stdinOption });
        const lines = output.split('\r\n');
        expect(lines.length).toBe(8);
        if (stdinOption === 'sab') {
          expect(lines[4]).toBe('│ shared array buffer │ sab        │ yes       │ yes     │');
          expect(lines[5]).toBe('│ service worker      │ sw         │ yes       │         │');
        } else {
          if (supportsSAB) {
            expect(lines[4]).toBe('│ shared array buffer │ sab        │ yes       │         │');
          } else {
            expect(lines[4]).toBe('│ shared array buffer │ sab        │           │         │');
          }
          expect(lines[5]).toBe('│ service worker      │ sw         │ yes       │ yes     │');
        }
      });

      test(`should support terminal stdin via ${stdinOption}`, async ({ page, supportsSAB }) => {
        test.skip(stdinOption === 'sab' && !supportsSAB, 'SAB not available');
        const output = await page.evaluate(async stdinOption => {
          const { keys, shellSetupEmpty, terminalInput } = globalThis.cockle;
          const { shell, output } = await shellSetupEmpty({ stdinOption });
          const { enter, EOT } = keys;
          const cmd = shell.inputLine('wc');
          await terminalInput(shell, ['a', ' ', 'b', enter, 'c', enter, EOT]);
          await cmd;
          return output.text;
        }, stdinOption);
        expect(output).toMatch(/^wc\r\na b\r\nc\r\n {6}2 {7}3 {7}6\r\n/);
      });

      test(`should support terminal stdin via ${stdinOption} of an ansi escape sequence`, async ({
        page,
        supportsSAB
      }) => {
        test.skip(stdinOption === 'sab' && !supportsSAB, 'SAB not available');
        const output = await page.evaluate(async stdinOption => {
          const { keys, shellSetupEmpty, terminalInput } = globalThis.cockle;
          const { shell, output } = await shellSetupEmpty({ stdinOption });
          const { downArrow, enter, EOT } = keys;
          const cmd = shell.inputLine('wc');
          await terminalInput(shell, ['a', downArrow, 'b', enter, EOT]);
          await cmd;
          return output.text;
        }, stdinOption);
        expect(output).toMatch('wc\r\na^[[Bb\r\n      1       1       6\r\n');
      });

      test(`should support terminal stdin via ${stdinOption} more than once`, async ({
        page,
        supportsSAB
      }) => {
        test.skip(stdinOption === 'sab' && !supportsSAB, 'SAB not available');
        const output = await page.evaluate(async stdinOption => {
          const { keys, shellSetupEmpty, terminalInput } = globalThis.cockle;
          const { shell, output } = await shellSetupEmpty({ stdinOption });
          const { enter, EOT } = keys;
          const cmd = shell.inputLine('wc');
          await terminalInput(shell, ['a', ' ', 'b', enter, 'c', enter, EOT]);
          await cmd;
          const ret0 = output.textAndClear();

          const cmd2 = shell.inputLine('wc');
          await terminalInput(shell, ['d', 'e', ' ', 'f', enter, EOT]);
          await cmd2;
          const ret1 = output.text;
          return [ret0, ret1];
        }, stdinOption);
        expect(output[0]).toMatch(/^wc\r\na b\r\nc\r\n {6}2 {7}3 {7}6\r\n/);
        expect(output[1]).toMatch(/^wc\r\nde f\r\n {6}1 {7}2 {7}5\r\n/);
      });

      test(`should support terminal stdin with poll timeout via ${stdinOption}`, async ({
        page,
        supportsSAB
      }) => {
        test.skip(stdinOption === 'sab' && !supportsSAB, 'SAB not available');
        // Test WorkerIO.poll(timeoutMs) using vim which uses a 4 second timeout.
        const output = await page.evaluate(async stdinOption => {
          const { delay, keys, shellSetupEmpty, terminalInput } = globalThis.cockle;
          const { escape } = keys;
          const { shell, output } = await shellSetupEmpty({
            color: true,
            stdinOption
          });
          const cmd = shell.inputLine('vim');
          await terminalInput(shell, ['i', 'a', 'b', 'c']);
          await delay(4500); // Delay > 4 seconds to force timeout on poll() call.
          await terminalInput(shell, ['Z', 'z', escape, ':', 'w', 'q', ' ', 'o', 'u', 't', '\r']);
          await cmd;
          output.clear();
          await shell.inputLine('cat out');
          return output.text;
        }, stdinOption);
        expect(output).toMatch(/^cat out\r\nabcZz\r\n/);
      });

      const delaysMs = [10, 100, 1100];
      delaysMs.forEach(delayMs => {
        test(`should support ${delayMs} ms delay between keys via ${stdinOption}`, async ({
          page,
          supportsSAB
        }) => {
          test.skip(stdinOption === 'sab' && !supportsSAB, 'SAB not available');
          const output = await page.evaluate(
            async ({ stdinOption, delayMs }) => {
              const { delay, keys, shellSetupSimple, terminalInput } = globalThis.cockle;
              const { shell, output } = await shellSetupSimple({
                color: true,
                stdinOption
              });
              const cmd = shell.inputLine('vim file1');
              const inputs = [keys.rightArrow, 'a', 'X', keys.escape, ':', 'w', 'q', '\r'];
              for (const input of inputs) {
                await delay(delayMs);
                await terminalInput(shell, [input]);
              }
              await cmd;
              output.clear();
              await shell.inputLine('cat file1');
              return output.text;
            },
            { stdinOption, delayMs }
          );
          expect(output).toMatch(/^cat file1\r\nCoXntents of the file\r\n/);
        });
      });

      const nchars = [10, 100, 1_000, 10_000];
      nchars.forEach(nchar => {
        const input = sequenceOfLetters(nchar);

        test(`should async read ${nchar} characters from stdin via ${stdinOption}`, async ({
          page,
          supportsSAB
        }) => {
          test.skip(stdinOption === 'sab' && !supportsSAB, 'SAB not available');
          const output = await page.evaluate(
            async ({ stdinOption, input }) => {
              const { delay, keys, shellSetupEmpty } = globalThis.cockle;
              const { shell, output } = await shellSetupEmpty({ stdinOption });

              const runCmd = shell.inputLine('js-test stdin');
              await delay(100);
              await shell.input(input + keys.enter);
              await shell.input(keys.EOT);
              await runCmd;

              return output.text;
            },
            { stdinOption, input }
          );

          const lines = output.split('\r\n');
          expect(lines).toHaveLength(4);
          expect(lines[1]).toEqual(input);
          expect(lines[2]).toEqual(input.toUpperCase());
        });

        test(`should sync read ${nchar} characters from stdin via ${stdinOption}`, async ({
          page,
          supportsSAB
        }) => {
          test.skip(stdinOption === 'sab' && !supportsSAB, 'SAB not available');
          const output = await page.evaluate(
            async ({ stdinOption, input }) => {
              const { delay, keys, shellSetupEmpty } = globalThis.cockle;
              const { shell, output } = await shellSetupEmpty({ stdinOption });

              const runCmd = shell.inputLine('vim');
              await delay(100);
              await shell.input('i');
              await delay(100);
              await shell.input(input);
              await shell.input(keys.escape + ':wq out\r');
              await runCmd;

              output.clear();
              await shell.inputLine('cat out');
              return output.text;
            },
            { stdinOption, input }
          );

          const lines = output.split('\r\n');
          expect(lines).toHaveLength(3);
          expect(lines[1]).toEqual(input);
        });
      });
    });
  });

  test.describe('constructor', () => {
    test('should support setting aliases', async ({ page }) => {
      const output = await page.evaluate(async () => {
        const aliases = { my_alias: 'target --something' };
        const { output, shell } = await globalThis.cockle.shellSetupEmpty({ aliases });
        await shell.inputLine('alias my_alias');
        return output.text;
      });
      expect(output).toMatch(/^alias my_alias\r\nmy_alias='target --something'\r\n/);
    });

    test('should support setting environment variables', async ({ page }) => {
      const output = await page.evaluate(async () => {
        const environment = { ABC: 'some_value' };
        const { output, shell } = await globalThis.cockle.shellSetupEmpty({ environment });
        await shell.inputLine('env | grep ABC');
        return output.text;
      });
      expect(output).toMatch(/^env | grep ABC'\r\nABC=some_value\r\n/);
    });

    test('should support deleting environment variables', async ({ page }) => {
      const exitCode = await page.evaluate(async () => {
        const environment = { PS1: null };
        const { shell } = await globalThis.cockle.shellSetupEmpty({ environment });
        await shell.inputLine('env | grep PS1');
        return await shell.exitCode();
      });
      expect(exitCode).toEqual(0);
    });

    test('should set env vars for shellId and browsingContextId', async ({ page }) => {
      const output = await page.evaluate(async () => {
        const { shellManager, shellSetupEmpty } = globalThis.cockle;
        // Use ShellManager so that browsingContextId is set.
        const { output, shell } = await shellSetupEmpty({ shellManager });
        await shell.inputLine('env | sort | grep COCKLE');
        return output.text;
      });
      const lines = output.split('\r\n');
      expect(lines[1]).toMatch(/^COCKLE_BROWSING_CONTEXT_ID=/);
      expect(lines[2]).toMatch(/^COCKLE_SHELL_ID=/);
    });

    const cwd_and_expected: { cwd: string | undefined; expected: string }[] = [
      { cwd: '/drive', expected: '/drive' },
      { cwd: '/drive/dir', expected: '/drive/dir' },
      { cwd: '/drive/dir/subdir', expected: '/drive/dir/subdir' },
      { cwd: undefined, expected: '/drive' },
      { cwd: '', expected: '/drive' },
      { cwd: '/', expected: '/' },
      { cwd: '/does-not-exist', expected: '/drive' }
    ];
    cwd_and_expected.forEach(obj => {
      test(`should support setting cwd to ${obj.cwd}`, async ({ page }) => {
        const { cwd, expected } = obj;
        const output = await shellLineComplex(page, 'pwd', { cwd });
        expect(output).toMatch(expected);
      });
    });

    [undefined, 'web_user', 'someone'].forEach(user => {
      test(`should support setting user to ${user}`, async ({ page }) => {
        const output = await shellLineComplexN(
          page,
          ['echo $HOME $LOGNAME $USER', 'ls /home', 'cd $HOME', 'pwd'],
          { user }
        );
        const expected = user ?? DEFAULT_USER;
        expect(output[0]).toMatch(`\r\n/home/${expected} ${expected} ${expected}\r\n`);
        expect(output[1]).toMatch(`\r\n${expected}\r\n`);
        expect(output[3]).toMatch(`\r\n/home/${expected}\r\n`);
      });

      test(`should support writing to home directory of user ${user}`, async ({ page }) => {
        const output = await shellLineComplexN(
          page,
          ['echo hello > $HOME/afile', 'cat $HOME/afile'],
          { user }
        );
        expect(output[1]).toMatch('\r\nhello\r\n');
      });
    });

    ['spa ce', '£', 'br(', 's*', '"', '+', '🚀'].forEach(name => {
      test(`should not register invalid command name '${name}'`, async ({ page }) => {
        const output = await page.evaluate(async name => {
          const { externalCommands, shellSetupEmpty } = globalThis.cockle;
          // Add another entry to externalCommands with the invalid name.
          externalCommands[name] = externalCommands['external-tab'];
          const { output, shell } = await shellSetupEmpty({ externalCommands });
          await shell.inputLine('which external-tab');
          const ret = [await shell.exitCode(), output.textAndClear()];

          await shell.inputLine(`which '${name}'`);
          ret.push(await shell.exitCode(), output.text);
          return ret;
        }, name);
        expect(output[0]).toBe(0);
        expect(output[1]).toMatch('\r\nexternal-tab\r\n');
        expect(output[2]).toBe(1);
        expect(output[3]).toMatch(`\r\nwhich: no ${name} command\r\n`);
      });
    });
  });

  test.describe('themeChange', () => {
    const modes = ['dark', 'light'];
    modes.forEach(mode => {
      test(`should support known ${mode} mode`, async ({ page }) => {
        const output = await page.evaluate(async mode => {
          const { delay, shellSetupEmpty } = globalThis.cockle;
          const { output, shell } = await shellSetupEmpty({ color: true });
          const isDarkMode = mode === 'dark';
          shell.themeChange(isDarkMode);
          await delay(10);
          await shell.inputLine('');
          await delay(10);
          const ret0 = output.textAndClear();
          await shell.inputLine('env|grep DARK_MODE --color=never');
          return [ret0, output.text];
        }, mode);
        // Note: shell cannot handle determining the terminal background color unless it is
        // connected to a real terminal (e.g. xtermjs) or the required ansi sequence is mocked.
        // Here only testing mode being known dark or light.
        const lines = output[0].split('\r\n');
        const promptLine = lines[1];
        // Extract color from the start of the prompt.
        // These checks will change if the prompt color is changed.
        if (mode === 'dark') {
          expect(promptLine.slice(0, 7)).toEqual('\x1B[1;32m'); // Bold green
        } else if (mode === 'light') {
          expect(promptLine.slice(0, 7)).toEqual('\x1B[0;32m'); // Green
        } else {
          throw Error('Unexpected dark/light mode value');
        }

        expect(output[1]).toMatch(mode === 'dark' ? 'COCKLE_DARK_MODE=1' : 'COCKLE_DARK_MODE=0');
      });
    });
  });

  test.describe('constructor options override cockle-config.json', () => {
    test('aliases', async ({ page }) => {
      const cmd = 'alias git';

      // Control.
      const outputA = (await shellLineSimple(page, cmd)).split('\r\n');
      expect(outputA).toHaveLength(3);
      expect(outputA[1]).toBe("git='git2cpp'");

      // Set in constructor options.
      const optionsB = { aliases: { git: 'other' } };
      const outputB = (await shellLineSimple(page, cmd, optionsB)).split('\r\n');
      expect(outputB).toHaveLength(3);
      expect(outputB[1]).toBe("git='other'");

      // Set to empty string in constructor options.
      const optionsC = { aliases: { git: '' } };
      const outputC = (await shellLineSimple(page, cmd, optionsC)).split('\r\n');
      expect(outputC).toHaveLength(3);
      expect(outputC[1]).toBe("git=''");
    });

    test('environment variables', async ({ page }) => {
      const cmd = 'env | grep GIT_AUTHOR_EMAIL';

      // Control.
      const outputA = (await shellLineSimple(page, cmd)).split('\r\n');
      expect(outputA).toHaveLength(3);
      expect(outputA[1]).toBe('GIT_AUTHOR_EMAIL=jane.doe@blabla.com');

      // Set in constructor options.
      const optionsB = { environment: { GIT_AUTHOR_EMAIL: 'other@somewhere.eu' } };
      const outputB = (await shellLineSimple(page, cmd, optionsB)).split('\r\n');
      expect(outputB).toHaveLength(3);
      expect(outputB[1]).toBe('GIT_AUTHOR_EMAIL=other@somewhere.eu');

      // Set to empty string in constructor options.
      const optionsC = { environment: { GIT_AUTHOR_EMAIL: '' } };
      const outputC = (await shellLineSimple(page, cmd, optionsC)).split('\r\n');
      expect(outputC).toHaveLength(3);
      expect(outputC[1]).toBe('GIT_AUTHOR_EMAIL=');

      // Delete in constructor options.
      const optionsD = { environment: { GIT_AUTHOR_EMAIL: undefined } };
      const outputD = (await shellLineSimple(page, cmd, optionsD)).split('\r\n');
      expect(outputD).toHaveLength(2);
    });
  });

  test.describe('tab complete with synchronous stdin prompt', () => {
    // Initial files includes filename long enough to be over half terminal width so that tab
    // complete possiblities are displayed in a single column, one file per line.
    const initialFiles = {
      a0_very_very_very_very_very_very_very_very_very_very_very_long_file_name: '',
      a1: '',
      a2: '',
      a3: '',
      a4: '',
      a5: '',
      a6: '',
      a7: '',
      a8: '',
      a9: ''
    };

    test('check no prompt if enough terminal lines to display them all', async ({ page }) => {
      const output = await page.evaluate(
        async ({ initialFiles }) => {
          const { shellSetupEmpty, terminalInput } = globalThis.cockle;
          const { shell, output } = await shellSetupEmpty({ initialFiles });
          await shell.setSize({ rows: 12, columns: 80 }); // 2 more than number of files
          output.clear();
          await terminalInput(shell, ['l', 's', ' ', 'a', '\t']);
          return output.text;
        },
        { initialFiles }
      );
      const lines = output.split('\r\n');
      expect(lines).toHaveLength(12);
      expect(lines[0]).toEqual('ls a');
      expect(lines[1]).toMatch(/^a0_very_very/);
      expect(lines[10]).toEqual('a9');
      expect(lines.at(-1)).toMatch(/ls a$/);
    });

    const stdinOptions = ['sab', 'sw'];
    stdinOptions.forEach(stdinOption => {
      test(`check prompt accepted using y via ${stdinOption}`, async ({ page, supportsSAB }) => {
        test.skip(stdinOption === 'sab' && !supportsSAB, 'SAB not available');
        const output = await page.evaluate(
          async ({ stdinOption, initialFiles }) => {
            const { shellSetupEmpty, terminalInput } = globalThis.cockle;
            const { shell, output } = await shellSetupEmpty({ initialFiles, stdinOption });
            await shell.setSize({ rows: 11, columns: 80 }); // 1 more than number of files
            output.clear();

            terminalInput(shell, ['l', 's', ' ', 'a', '\t']);
            await output.contains('possibilities (y or n)?');
            await terminalInput(shell, ['y']);
            return output.text;
          },
          { stdinOption, initialFiles }
        );
        const lines = output.split('\r\n');
        expect(lines).toHaveLength(13);
        expect(lines[0]).toEqual('ls a');
        expect(lines[1]).toEqual('Display all 10 possibilities (y or n)?');
        expect(lines[2]).toMatch(/^a0_very_very/);
        expect(lines[11]).toEqual('a9');
        expect(lines.at(-1)).toMatch(/ls a$/);
      });

      const rejectChars = ['n', '\x03', '\x04'];
      rejectChars.forEach(rejectChar => {
        test(`check prompt rejected using ascii ${rejectChar.charCodeAt(0)} via ${stdinOption}`, async ({
          page,
          supportsSAB
        }) => {
          test.skip(stdinOption === 'sab' && !supportsSAB, 'SAB not available');
          const output = await page.evaluate(
            async ({ stdinOption, initialFiles, rejectChar }) => {
              const { shellSetupEmpty, terminalInput } = globalThis.cockle;
              const { shell, output } = await shellSetupEmpty({ initialFiles, stdinOption });
              await shell.setSize({ rows: 11, columns: 80 }); // 1 more than number of files
              output.clear();

              terminalInput(shell, ['l', 's', ' ', 'a', '\t']);
              await output.contains('possibilities (y or n)?');
              await terminalInput(shell, [rejectChar]);
              return output.text;
            },
            { stdinOption, initialFiles, rejectChar }
          );
          const lines = output.split('\r\n');
          expect(lines).toHaveLength(3);
          expect(lines[0]).toEqual('ls a');
          expect(lines[1]).toEqual('Display all 10 possibilities (y or n)?');
          expect(lines.at(-1)).toMatch(/ls a$/);
        });
      });
    });
  });
});
