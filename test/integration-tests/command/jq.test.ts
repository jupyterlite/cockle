import { expect } from '@playwright/test';
import { describeCoiAndNonCoi, shellLineSimple, shellLineSimpleN, test } from '../utils';

// Use -M (monochrome) as jq colors its output when writing to a terminal.
describeCoiAndNonCoi('jq command', () => {
  const options = {
    initialFiles: { 'data.json': '{"a": 1, "b": [2, 3], "c": "hello"}\n' }
  };

  test('should write version', async ({ page }) => {
    const output = await shellLineSimple(page, 'jq --version');
    expect(output).toMatch(/^jq --version\r\njq-\d+\.\d+(\.\d+)?\r\n/);
  });

  test('should error on missing file', async ({ page }) => {
    const output = await page.evaluate(async () => {
      const { output, shell } = await globalThis.cockle.shellSetupEmpty();
      await shell.inputLine('jq -M . missing.json');
      return [output.text, await shell.exitCode()];
    });
    expect(output[0]).toContain('jq: error: Could not open file missing.json');
    expect(output[1]).toEqual(2);
  });

  test('should filter file', async ({ page }) => {
    const output = await shellLineSimpleN(
      page,
      ['jq -M .a data.json', 'jq -M -c .b data.json', 'jq -M -r .c data.json'],
      options
    );
    expect(output[0]).toMatch('jq -M .a data.json\r\n1\r\n');
    expect(output[1]).toMatch('jq -M -c .b data.json\r\n[2,3]\r\n');
    expect(output[2]).toMatch('jq -M -r .c data.json\r\nhello\r\n');
  });

  test('should pretty print in color', async ({ page }) => {
    const output = await shellLineSimple(page, 'jq . data.json', { ...options, color: true });
    // jq default colors.
    const reset = '\x1B[0m';
    const key = '\x1B[1;34m';
    const num = '\x1B[0;39m';
    const str = '\x1B[0;32m';
    const obj = '\x1B[1;39m'; // Also used for arrays.
    expect(output).toMatch(
      'jq . data.json\r\n' +
        `${obj}{${reset}\r\n` +
        `  ${key}"a"${reset}${obj}:${reset} ${num}1${reset}${obj},${reset}\r\n` +
        `  ${key}"b"${reset}${obj}:${reset} ${obj}[${reset}\r\n` +
        `    ${num}2${reset}${obj},${reset}\r\n` +
        `    ${num}3${reset}\r\n` +
        `  ${obj}]${reset}${obj},${reset}\r\n` +
        `  ${key}"c"${reset}${obj}:${reset} ${str}"hello"${reset}\r\n` +
        `${obj}}${reset}\r\n`
    );
  });

  test('should accept redirected input', async ({ page }) => {
    const output = await shellLineSimple(page, 'jq -M .a < data.json', options);
    expect(output).toMatch('jq -M .a < data.json\r\n1\r\n');
  });

  test('should accept input from pipe', async ({ page }) => {
    const output = await shellLineSimple(page, 'cat data.json | jq -M .a', options);
    expect(output).toMatch('cat data.json | jq -M .a\r\n1\r\n');
  });

  test('should support regular expressions', async ({ page }) => {
    const output = await shellLineSimpleN(page, [
      'jq -M -n \'"abc" | test("b")\'',
      'jq -M -n \'"abc" | test("d")\''
    ]);
    expect(output[0]).toMatch('\r\ntrue\r\n');
    expect(output[1]).toMatch('\r\nfalse\r\n');
  });

  const stdinOptions: string[] = ['sab', 'sw'];
  stdinOptions.forEach(stdinOption => {
    test(`should accept stdin via ${stdinOption}`, async ({ page, supportsSAB }) => {
      test.skip(stdinOption === 'sab' && !supportsSAB, 'SAB not available');
      const output = await page.evaluate(async stdinOption => {
        const { keys, shellSetupEmpty, terminalInput } = globalThis.cockle;
        const { shell, output } = await shellSetupEmpty({ stdinOption });
        const { enter, EOT } = keys;
        const cmd = shell.inputLine('jq -M -c .');
        await terminalInput(shell, [...('{"a": 1}' + enter + '[2,  3]' + enter + EOT)]);
        await cmd;
        return output.text;
      }, stdinOption);
      // Each line of input is followed by its output.
      expect(output).toMatch('jq -M -c .\r\n{"a": 1}\r\n{"a":1}\r\n[2,  3]\r\n[2,3]\r\n');
    });
  });
});
