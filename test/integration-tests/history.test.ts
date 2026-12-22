import { expect } from '@playwright/test';
import { describeCoiAndNonCoi, shellLineSimpleN, test } from './utils';

describeCoiAndNonCoi('history', () => {
  test('should be stored', async ({ page }) => {
    const output = await shellLineSimpleN(page, ['cat a', 'echo', 'ls', 'history']);
    expect(output.at(-1)).toMatch(
      '\r\n    0  cat a\r\n    1  echo\r\n    2  ls\r\n    3  history\r\n'
    );
  });

  test('should ignore duplicates', async ({ page }) => {
    const output = await shellLineSimpleN(page, ['cat a', 'cat a', 'history']);
    expect(output.at(-1)).toMatch('\r\n    0  cat a\r\n    1  history\r\n');
  });

  test('should ignore commands starting with whitespace', async ({ page }) => {
    const output = await shellLineSimpleN(page, [' ls', 'history']);
    expect(output.at(-1)).toMatch('\r\n    0  history\r\n');
  });

  test('should clear using -c flag', async ({ page }) => {
    const output = await shellLineSimpleN(page, [
      'cat a',
      'history',
      'history -c',
      'ls',
      'history'
    ]);
    expect(output[1]).toMatch('\r\n    0  cat a\r\n    1  history\r\n');
    expect(output[4]).toMatch('\r\n    0  ls\r\n    1  history\r\n');
  });

  /*
  test('should limit storage to max size', async ({ page }) => {
    const output = await page.evaluate(async () => {
      const { shell, output } = await globalThis.cockle.shellSetupEmpty();
      const { history } = shell;
      history.setMaxSize(5);

      await shell._runCommands('cat');
      await shell._runCommands('echo');
      await shell._runCommands('ls');
      await shell._runCommands('uname');
      await shell._runCommands('uniq');
      output.clear();

      await shell._runCommands('history');
      return output.text;
    });
    expect(output).toEqual(
      '    0  echo\r\n    1  ls\r\n    2  uname\r\n    3  uniq\r\n    4  history\r\n'
    );
  });

  /*
  test('should clip history when reduce max size', async ({ page }) => {
    const output = await page.evaluate(async () => {
      const { shell, output } = await globalThis.cockle.shellSetupEmpty();
      const { history } = shell;
      history.setMaxSize(5);

      await shell._runCommands('cat');
      await shell._runCommands('echo');
      await shell._runCommands('ls');
      await shell._runCommands('uname');
      await shell._runCommands('uniq');
      output.clear();

      history.setMaxSize(3);

      await shell._runCommands('history');
      return output.text;
    });
    expect(output).toEqual('    0  uname\r\n    1  uniq\r\n    2  history\r\n');
  });
*/

  test('should rerun commands using !index syntax, negative and positive', async ({ page }) => {
    const output = await shellLineSimpleN(page, ['cat a', 'echo hello', 'ls', '!-2', '!1']);
    expect(output[3]).toMatch(/^!-2\r\necho hello\r\nhello\r\n/);
    expect(output[4]).toMatch(/^!1\r\necho hello\r\nhello\r\n/);
  });

  test('should handle !index out of bounds', async ({ page }) => {
    const output = await shellLineSimpleN(page, ['ls', '!1']);
    expect(output[1]).toMatch('!1: event not found');
  });

  test('should scroll up and down', async ({ page }) => {
    const output = await page.evaluate(async () => {
      const { shell, output } = await globalThis.cockle.shellSetupEmpty();
      const { keys } = globalThis.cockle;
      const { downArrow, upArrow } = keys;
      await shell.inputLine('cat a');
      await shell.inputLine('echo hello');
      await shell.inputLine('ls');
      output.clear();

      await shell.input(upArrow);
      await shell.input(upArrow);
      const ret = [output.textAndClear()];

      await shell.input(upArrow);
      ret.push(output.textAndClear());

      await shell.input(upArrow);
      ret.push(output.textAndClear());

      await shell.input(downArrow);
      ret.push(output.textAndClear());

      await shell.input(downArrow);
      ret.push(output.textAndClear());

      await shell.input(downArrow);
      ret.push(output.textAndClear());
      return ret;
    });
    expect(output[0]).toMatch(/echo hello$/);
    expect(output[1]).toMatch(/cat a$/);
    expect(output[2]).toMatch(/cat a$/);
    expect(output[3]).toMatch(/echo hello$/);
    expect(output[4]).toMatch(/ls$/);
    expect(output[5]).toMatch(/ $/);
  });
});
