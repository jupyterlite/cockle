import { expect } from '@playwright/test';
import { describeCoiAndNonCoi, shellInputsSimple, shellInputsSimpleN, test } from '../utils';

const cmdName = ['js-test', 'js-tab'];
cmdName.forEach(cmdName => {
  describeCoiAndNonCoi(cmdName, () => {
    test('should register', async ({ page }) => {
      const output = await page.evaluate(async cmdName => {
        const { shell, output } = await globalThis.cockle.shellSetupEmpty();
        await shell.inputLine(`cockle-config command ${cmdName}`);
        return output.text;
      }, cmdName);
      expect(output).toMatch(`│ ${cmdName.padEnd(7)} │ ${cmdName} │`);
    });

    test('should write to stdout', async ({ page }) => {
      const output = await page.evaluate(async cmdName => {
        const { shell, output } = await globalThis.cockle.shellSetupEmpty();
        await shell.inputLine(`${cmdName} stdout`);
        return output.text;
      }, cmdName);
      expect(output).toMatch('\r\nOutput line 1\r\nOutput line 2\r\n');
    });

    test('should write to file', async ({ page }) => {
      const output = await page.evaluate(async cmdName => {
        const { shell, output } = await globalThis.cockle.shellSetupEmpty();
        await shell.inputLine(`${cmdName} stdout > out.txt`);
        const out0 = output.textAndClear();
        await shell.inputLine('cat out.txt');
        return [out0, output.text];
      }, cmdName);
      expect(output[0]).not.toMatch('Output line');
      expect(output[1]).toMatch('cat out.txt\r\nOutput line 1\r\nOutput line 2\r\n');
    });

    test('should write to stderr', async ({ page }) => {
      const output = await page.evaluate(async cmdName => {
        const { shell, output } = await globalThis.cockle.shellSetupEmpty();
        await shell.inputLine(`${cmdName} stderr > out.txt`);
        return output.text;
      }, cmdName);
      expect(output).toMatch('Error message\r\n');
    });

    test('should write to named file', async ({ page }) => {
      const output = await page.evaluate(async cmdName => {
        const { shell, output } = await globalThis.cockle.shellSetupEmpty();
        await shell.inputLine(`${cmdName} writefile`);
        output.clear();
        await shell.inputLine('cat writefile.txt');
        return output.text;
      }, cmdName);
      expect(output).toMatch(`\r\nFile written by ${cmdName}\r\n`);
    });

    test('should read from named file', async ({ page }) => {
      const output = await page.evaluate(async cmdName => {
        const { shell, output } = await globalThis.cockle.shellSetupEmpty();
        await shell.inputLine(`${cmdName} readfile`); // Fails, no such file.
        const ret0 = output.textAndClear();
        await shell.inputLine('echo abcdefghij0123456789 > readfile.txt');
        output.clear();
        await shell.inputLine(`${cmdName} readfile`); // Succeeds and echoes to stdout.
        return [ret0, output.text];
      }, cmdName);
      expect(output[0]).toMatch('\r\nUnable to open file readfile.txt for reading\r\n');
      expect(output[1]).toMatch('\r\nabcdefghij0123456789\r\n');
    });

    test('should read unicode from named file', async ({ page }) => {
      const output = await page.evaluate(async cmdName => {
        const { shell, output } = await globalThis.cockle.shellSetupEmpty();
        await shell.inputLine("echo 'héllo 🎉' > readfile.txt");
        output.clear();
        await shell.inputLine(`${cmdName} readfile`);
        return output.text;
      }, cmdName);
      expect(output).toMatch('\r\nhéllo 🎉\r\n');
    });

    test('should return exit code', async ({ page }) => {
      const exitCodes = await page.evaluate(async cmdName => {
        const { shell } = await globalThis.cockle.shellSetupEmpty();
        await shell.inputLine(cmdName);
        const exitCode0 = await shell.exitCode();
        await shell.inputLine(`${cmdName} exitCode`);
        const exitCode1 = await shell.exitCode();
        return [exitCode0, exitCode1];
      }, cmdName);
      expect(exitCodes).toEqual([0, 1]);
    });

    test('should report error and exit code if command throws', async ({ page }) => {
      const output = await page.evaluate(async cmdName => {
        const { shell, output } = await globalThis.cockle.shellSetupEmpty();
        await shell.inputLine(`${cmdName} throw`);
        return [await shell.exitCode(), output.text];
      }, cmdName);
      expect(output[0]).toEqual(126);
      expect(output[1]).toMatch('Error: This is an error thrown by javascript command ' + cmdName);
    });

    test('should set new environment variable', async ({ page }) => {
      const output = await page.evaluate(async cmdName => {
        const { shell, output } = await globalThis.cockle.shellSetupEmpty();
        await shell.inputLine(`${cmdName} environment`);
        output.clear();
        await shell.inputLine('env | grep TEST_JS_VAR');
        return output.text;
      }, cmdName);
      expect(output).toMatch('\r\nTEST_JS_VAR=123\r\n');
    });

    test('should change environment variable', async ({ page }) => {
      const output = await page.evaluate(async cmdName => {
        const { shell, output } = await globalThis.cockle.shellSetupEmpty();
        await shell.inputLine('export TEST_JS_VAR=abc');
        output.clear();
        await shell.inputLine('env | grep TEST_JS_VAR');
        const ret0 = output.textAndClear();
        await shell.inputLine(`${cmdName} environment`);
        output.clear();
        await shell.inputLine('env | grep TEST_JS_VAR');
        return [ret0, output.text];
      }, cmdName);
      expect(output[0]).toMatch('\r\nTEST_JS_VAR=abc\r\n');
      expect(output[1]).toMatch('\r\nTEST_JS_VAR=123\r\n');
    });

    test('should delete environment variable', async ({ page }) => {
      const output = await page.evaluate(async cmdName => {
        const { shell, output } = await globalThis.cockle.shellSetupEmpty();
        await shell.inputLine('export TEST_JS_VAR2=9876');
        output.clear();
        await shell.inputLine('env | grep TEST_JS_VAR2');
        const text0 = output.textAndClear();
        const exitCode0 = await shell.exitCode();
        await shell.inputLine(`${cmdName} environment`); // Sets TEST_JS_VAR, deletes TEST_JS_VAR2
        output.clear();
        await shell.inputLine('env | grep TEST_JS_VAR2');
        const text1 = output.textAndClear();
        const exitCode1 = await shell.exitCode();
        return [text0, exitCode0, text1, exitCode1];
      }, cmdName);

      let lines = output[0].split('\r\n');
      expect(lines).toHaveLength(3);
      expect(lines[1]).toEqual('TEST_JS_VAR2=9876');
      //expect(output[1]).toEqual(0);  // TODO: this is 1 but should be 0 ???

      lines = output[2].split('\r\n');
      expect(lines).toHaveLength(2);
      expect(output[3]).toEqual(1);
    });

    test('should be passed command name', async ({ page }) => {
      const output = await page.evaluate(async cmdName => {
        const { shell, output } = await globalThis.cockle.shellSetupEmpty();
        await shell.inputLine(`${cmdName} name`);
        return output.text;
      }, cmdName);
      expect(output).toMatch(`\r\n${cmdName}\r\n`);
    });

    test('should read from pipe', async ({ page }) => {
      const output = await page.evaluate(async cmdName => {
        const { shell, output } = await globalThis.cockle.shellSetupSimple();
        await shell.inputLine(`cat file2 | ${cmdName} stdin`);
        return output.text;
      }, cmdName);
      expect(output).toMatch(`cat file2 | ${cmdName} stdin\r\nSOME OTHER FILE\r\nSECOND LINE\r\n`);
    });

    test('should read from file', async ({ page }) => {
      const output = await page.evaluate(async cmdName => {
        const { shell, output } = await globalThis.cockle.shellSetupSimple();
        await shell.inputLine(`${cmdName} stdin < file2`);
        return output.text;
      }, cmdName);
      expect(output).toMatch(`${cmdName} stdin < file2\r\nSOME OTHER FILE\r\nSECOND LINE\r\n`);
    });

    const stdinOptions = ['sab', 'sw'];
    stdinOptions.forEach(stdinOption => {
      test(`should read from stdin via ${stdinOption} line buffered`, async ({
        page,
        supportsSAB
      }) => {
        test.skip(stdinOption === 'sab' && !supportsSAB, 'SAB not available');
        const output = await page.evaluate(
          async ([stdinOption, cmdName]) => {
            const { keys, shellSetupEmpty, terminalInput } = globalThis.cockle;
            const { shell, output } = await shellSetupEmpty({ stdinOption });
            const cmd = shell.inputLine(`${cmdName} stdin`);
            await terminalInput(shell, ['a', 'B', ' ', 'c', '\n', keys.EOT]);
            await cmd;
            return output.text;
          },
          [stdinOption, cmdName]
        );
        expect(output).toMatch(`${cmdName} stdin\r\naB c\r\nAB C\r\n`);
      });

      test(`should read from stdin via ${stdinOption} line buffered with backspace`, async ({
        page,
        supportsSAB
      }) => {
        test.skip(stdinOption === 'sab' && !supportsSAB, 'SAB not available');
        const output = await page.evaluate(
          async ([stdinOption, cmdName]) => {
            const { keys, shellSetupEmpty, terminalInput } = globalThis.cockle;
            const { backspace, EOT } = keys;
            const { shell, output } = await shellSetupEmpty({ stdinOption });
            const cmd = shell.inputLine(`${cmdName} stdin`);
            await terminalInput(shell, ['a', 'B', backspace, 'c', '\n', EOT]);
            await cmd;
            return output.text;
          },
          [stdinOption, cmdName]
        );
        // Only check the output line.
        const lines = output.split('\r\n');
        expect(lines).toHaveLength(4);
        expect(lines[2]).toBe('AC');
      });

      test(`should read from stdin via ${stdinOption} char buffered`, async ({
        page,
        supportsSAB
      }) => {
        test.skip(stdinOption === 'sab' && !supportsSAB, 'SAB not available');
        const output = await page.evaluate(
          async ([stdinOption, cmdName]) => {
            const { keys, shellSetupEmpty, terminalInput, terminalInputUpperCaseReply } =
              globalThis.cockle;
            const { shell, output } = await shellSetupEmpty({ stdinOption });
            const cmd = shell.inputLine(`${cmdName} stdinchar`);
            await terminalInputUpperCaseReply(shell, output, ['a', 'B', ' ', 'c']);
            await terminalInput(shell, [keys.EOT], 0);
            await cmd;
            return output.text;
          },
          [stdinOption, cmdName]
        );
        expect(output).toMatch(`${cmdName} stdinchar\r\naABB  cC^D\r\n`);
      });

      test(`should read unicode from stdin via ${stdinOption}`, async ({ page, supportsSAB }) => {
        test.skip(stdinOption === 'sab' && !supportsSAB, 'SAB not available');
        const output = await page.evaluate(
          async ([stdinOption, cmdName]) => {
            const { keys, shellSetupEmpty, terminalInput, terminalInputUpperCaseReply } =
              globalThis.cockle;
            const { shell, output } = await shellSetupEmpty({ stdinOption });
            const cmd = shell.inputLine(`${cmdName} stdinchar`);
            await terminalInputUpperCaseReply(shell, output, ['a', 'B', '🎉', 'c']);
            await terminalInput(shell, [keys.EOT], 0);
            await cmd;
            return output.text;
          },
          [stdinOption, cmdName]
        );
        expect(output).toMatch(`${cmdName} stdinchar\r\naABB🎉🎉cC^D\r\n`);
      });

      test(`should call onPosixSignal callback when size changes whilst reading from stdin via ${stdinOption}`, async ({
        page,
        supportsSAB
      }) => {
        test.skip(stdinOption === 'sab' && !supportsSAB, 'SAB not available');
        const output = await page.evaluate(
          async ([stdinOption, cmdName]) => {
            const { delay, keys, shellSetupEmpty, terminalInput } = globalThis.cockle;
            const { shell, output } = await shellSetupEmpty({ stdinOption });
            const cmd = shell.inputLine(`${cmdName} onsignal stdin`);
            await terminalInput(shell, ['a', '\n']);
            await delay(100);
            await shell.setSize({ rows: 12, columns: 43 });
            await terminalInput(shell, ['b', '\n', keys.EOT]);
            await cmd;
            return output.text;
          },
          [stdinOption, cmdName]
        );
        expect(output).toMatch(
          `${cmdName} onsignal stdin\r\na\r\nA\r\nonsignal: SIGWINCH rows 12 x columns 43\r\nb\r\nB\r\n`
        );
      });

      // The onsignal handler writes the signal name, and the command continues to run.
      [
        {
          description: 'call onPosixSignal callback on Ctrl-C',
          args: 'onsignal stdin',
          inputs: ['a', '\r', '\x03'],
          expected: 'a\r\nA\r\n^Consignal: SIGINT\r\nb\r\nB\r\n'
        },
        {
          description: 'discard partial line on Ctrl-C',
          args: 'onsignal stdin',
          inputs: ['a', '\x03'],
          expected: 'a^Consignal: SIGINT\r\nb\r\nB\r\n'
        },
        {
          description: 'continue to run on Ctrl-C if no onPosixSignal callback',
          args: 'stdin',
          inputs: ['a', '\x03'],
          expected: 'a^Cb\r\nB\r\n'
        }
      ].forEach(({ description, args, inputs, expected }) => {
        test(`should ${description} via ${stdinOption}`, async ({ page, supportsSAB }) => {
          test.skip(stdinOption === 'sab' && !supportsSAB, 'SAB not available');
          const output = await page.evaluate(
            async ({ stdinOption, cmdText, inputs }) => {
              const { keys, shellSetupEmpty, terminalInput } = globalThis.cockle;
              const { shell, output } = await shellSetupEmpty({ stdinOption });
              const cmd = shell.inputLine(cmdText);
              await terminalInput(shell, inputs);
              await terminalInput(shell, ['b', '\r', keys.EOT]);
              await cmd;
              return [await shell.exitCode(), output.text];
            },
            { stdinOption, cmdText: `${cmdName} ${args}`, inputs }
          );
          expect(output).toEqual([0, `${cmdName} ${args}\r\n${expected}/drive$ `]);
        });
      });
    });

    test('should write color to stdout', async ({ page }) => {
      const output = await page.evaluate(async cmdName => {
        const { shell, output } = await globalThis.cockle.shellSetupSimple();
        await shell.inputLine(`${cmdName} color`);
        return output.text;
      }, cmdName);
      const lines = output.split('\r\n');
      // eslint-disable-next-line no-control-regex
      expect(lines[1]).toMatch(/^\x1b\[38;2;7;128;15mA\x1b\[1;0m/);
    });

    test('should not write color to file', async ({ page }) => {
      const output = await page.evaluate(async cmdName => {
        const { shell, output } = await globalThis.cockle.shellSetupSimple();
        await shell.inputLine(`${cmdName} color > out`);
        output.clear();
        await shell.inputLine('cat out');
        return output.text;
      }, cmdName);
      const lines = output.split('\r\n');
      expect(lines[1]).toMatch(/^ABCDEFGHIJKLMNOPQRSTUVWXYZ/);
    });

    test('should write shellId', async ({ page }) => {
      const output = await page.evaluate(async cmdName => {
        const { shellSetupEmpty } = globalThis.cockle;
        const { shell, output } = await shellSetupEmpty({ shellId: 'someShellId1234' });
        await shell.inputLine(`${cmdName} shellId`);
        return output.text;
      }, cmdName);
      expect(output).toMatch('\r\nshellId: someShellId1234\r\n');
    });

    test('should write size', async ({ page }) => {
      const output = await page.evaluate(async cmdName => {
        const { shellSetupEmpty } = globalThis.cockle;
        const { shell, output } = await shellSetupEmpty();
        await shell.inputLine(`${cmdName} size`);
        const ret0 = output.textAndClear();
        shell.setSize({ rows: 12, columns: 43 });
        await shell.inputLine(`${cmdName} size`);
        const ret1 = output.textAndClear();
        shell.setSize({ rows: -2, columns: -7 });
        await shell.inputLine(`${cmdName} size`);
        return [ret0, ret1, output.text];
      }, cmdName);
      expect(output[0]).toMatch('\r\nsize: rows 24 x columns 80\r\n');
      expect(output[1]).toMatch('\r\nsize: rows 12 x columns 43\r\n');
      expect(output[2]).toMatch('\r\nsize: rows 0 x columns 0\r\n');
    });

    test('should call onPosixSignal callback when size changes', async ({ page }) => {
      const output = await page.evaluate(async cmdName => {
        const { delay, shellSetupEmpty } = globalThis.cockle;
        const { shell, output } = await shellSetupEmpty();
        const cmd = shell.inputLine(`${cmdName} onsignal sleep`);
        await delay(500);
        await shell.setSize({ rows: 12, columns: 43 });
        await cmd;
        return output.text;
      }, cmdName);
      expect(output).toMatch('\r\nonsignal: SIGWINCH rows 12 x columns 43\r\n');
    });

    test('should emit commandStateChanged signals', async ({ page }) => {
      const output = await page.evaluate(async cmdName => {
        const { commandStateChanged, shell } = await globalThis.cockle.shellSetupEmpty({
          wantCommandStateChanged: true
        });
        await shell.inputLine(`${cmdName} stdout`);
        return commandStateChanged;
      }, cmdName);
      expect(output).toHaveLength(3);
      expect(output[0]).toEqual({
        commandId: 0,
        name: cmdName,
        args: ['stdout'],
        state: 'loading'
      });
      expect(output[1]).toEqual({ commandId: 0, state: 'running' });
      expect(output[2]).toEqual({ commandId: 0, exitCode: 0, state: 'finished' });
    });

    test('should emit finished commandStateChanged signal if command throws', async ({ page }) => {
      const output = await page.evaluate(async cmdName => {
        const { commandStateChanged, shell } = await globalThis.cockle.shellSetupEmpty({
          wantCommandStateChanged: true
        });
        await shell.inputLine(`${cmdName} throw`);
        const exitCode = await shell.exitCode();
        return { exitCode, commandStateChanged };
      }, cmdName);
      expect(output.exitCode).toEqual(126);

      const csc = output.commandStateChanged;
      expect(csc).toHaveLength(3);
      expect(csc[0]).toEqual({
        commandId: 0,
        name: cmdName,
        args: ['throw'],
        state: 'loading'
      });
      expect(csc[1]).toEqual({ commandId: 0, state: 'running' });
      expect(csc[2]).toEqual({ commandId: 0, exitCode: 126, state: 'finished' });
    });
  });
});

describeCoiAndNonCoi('tab complete js-tab command', () => {
  test('should show all positional arguments', async ({ page }) => {
    const output = await shellInputsSimple(page, ['j', 's', '-', 't', 'a', '\t', '\t']);
    const lines = output.split('\r\n');
    expect(lines[1]).toEqual('color        name         shellId      stderr       stdout');
    expect(lines[2]).toEqual('environment  onsignal     size         stdin        throw');
    expect(lines[3]).toEqual('exitCode     readfile     sleep        stdinchar    writefile');
  });

  test('should match the single possible starting with letter w', async ({ page }) => {
    expect(await shellInputsSimple(page, ['j', 's', '-', 't', 'a', '\t', 'w', '\t'])).toMatch(
      /^js-tab writefile $/
    );
  });

  test('should complete common start string st', async ({ page }) => {
    expect(await shellInputsSimple(page, ['j', 's', '-', 't', 'a', '\t', 's', 't', '\t'])).toMatch(
      /^js-tab std$/
    );
  });

  test('should show all possibles starting with std', async ({ page }) => {
    expect(
      await shellInputsSimple(page, ['j', 's', '-', 't', 'a', '\t', 's', 't', 'd', '\t'])
    ).toMatch(/^js-tab std\r\nstderr {5}stdin {6}stdinchar {2}stdout\r\n/);
  });

  test('should match two separate possibles', async ({ page }) => {
    expect(
      await shellInputsSimple(page, ['j', 's', '-', 't', 'a', '\t', 'w', '\t', 'n', '\t'])
    ).toMatch(/^js-tab writefile name $/);
  });

  test('should have environment available', async ({ page }) => {
    const message = page.waitForEvent('console', msg =>
      msg.text().startsWith('js-tab TEST_TAB_VAR')
    );
    await shellInputsSimpleN(page, [
      ['export TEST_TAB_VAR=xyz', '\r'],
      ['j', 's', '-', 't', 'a', '\t', '\t']
    ]);
    expect((await message).text()).toEqual('js-tab TEST_TAB_VAR=xyz');
  });

  test('should have file system available', async ({ page }) => {
    const message = page.waitForEvent('console', msg =>
      msg.text().startsWith('js-tab TEST_TAB_DIR')
    );
    await shellInputsSimpleN(page, [
      ['export TEST_TAB_DIR=.', '\r'],
      ['j', 's', '-', 't', 'a', '\t', '\t']
    ]);
    const text = (await message).text();
    expect(text).toMatch('dirA');
    expect(text).toMatch('file1');
    expect(text).toMatch('file2');
  });
});
