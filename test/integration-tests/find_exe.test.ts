import { expect } from '@playwright/test';
import { describeCoiAndNonCoi, shellLineSimpleN, test } from './utils';

describeCoiAndNonCoi('find executable file in PATH', () => {
  test('should find file in /bin', async ({ page }) => {
    const output = await shellLineSimpleN(page, [
      'which cmd_a',
      'touch /bin/cmd_a.js',
      'which cmd_a'
    ]);
    expect(output[0]).toMatch('which cmd_a\r\nwhich: no cmd_a command\r\n');
    expect(output[2]).toMatch('which cmd_a\r\n/bin/cmd_a.js\r\n');
  });

  test('should find file in second directory of PATH', async ({ page }) => {
    const output = await shellLineSimpleN(page, [
      'touch /tmp/cmd_a.js',
      'which cmd_a',
      'export PATH=/bin:/tmp',
      'which cmd_a'
    ]);
    expect(output[1]).toMatch('which cmd_a\r\nwhich: no cmd_a command\r\n');
    expect(output[3]).toMatch('which cmd_a\r\n/tmp/cmd_a.js\r\n');
  });

  test('should find file in first matching directory of PATH', async ({ page }) => {
    const output = await shellLineSimpleN(page, [
      'touch /bin/cmd_a.js /tmp/cmd_a.js',
      'export PATH=/bin:/tmp',
      'which cmd_a',
      'export PATH=/tmp:/bin',
      'which cmd_a'
    ]);
    expect(output[2]).toMatch('which cmd_a\r\n/bin/cmd_a.js\r\n');
    expect(output[4]).toMatch('which cmd_a\r\n/tmp/cmd_a.js\r\n');
  });

  test('should not find file with a different name', async ({ page }) => {
    const output = await shellLineSimpleN(page, [
      'touch /bin/cmd_a.txt /bin/cmd_ab.js',
      'which cmd_a'
    ]);
    expect(output[1]).toMatch('which cmd_a\r\nwhich: no cmd_a command\r\n');
  });

  test('should not find directory', async ({ page }) => {
    const output = await shellLineSimpleN(page, ['mkdir /bin/cmd_a.js', 'which cmd_a']);
    expect(output[1]).toMatch('which cmd_a\r\nwhich: no cmd_a command\r\n');
  });

  test('should find file in preference to registered command', async ({ page }) => {
    const output = await shellLineSimpleN(page, ['which ls', 'touch /bin/ls.js', 'which ls']);
    expect(output[0]).toMatch('which ls\r\nls\r\n');
    expect(output[2]).toMatch('which ls\r\n/bin/ls.js\r\n');
  });

  test('should find file using absolute path', async ({ page }) => {
    const output = await shellLineSimpleN(page, ['touch /tmp/cmd_a.js', 'which /tmp/cmd_a']);
    expect(output[1]).toMatch('which /tmp/cmd_a\r\n/tmp/cmd_a.js\r\n');
  });

  test('should find file using relative path', async ({ page }) => {
    const output = await shellLineSimpleN(page, [
      'touch /tmp/cmd_a.js',
      'cd /tmp',
      'which ./cmd_a',
      'cd /bin',
      'which ../tmp/cmd_a',
      'cd /',
      'which tmp/cmd_a'
    ]);
    expect(output[2]).toMatch('which ./cmd_a\r\n./cmd_a.js\r\n');
    expect(output[4]).toMatch('which ../tmp/cmd_a\r\n../tmp/cmd_a.js\r\n');
    expect(output[6]).toMatch('which tmp/cmd_a\r\ntmp/cmd_a.js\r\n');
  });

  test('should not normalise path', async ({ page }) => {
    const output = await shellLineSimpleN(page, [
      'touch /tmp/cmd_a.js',
      'which /tmp/../tmp//cmd_a'
    ]);
    expect(output[1]).toMatch('which /tmp/../tmp//cmd_a\r\n/tmp/../tmp//cmd_a.js\r\n');
  });

  test('should not search PATH for name containing a slash', async ({ page }) => {
    const output = await shellLineSimpleN(page, [
      'mkdir /tmp/sub',
      'touch /tmp/sub/cmd_a.js',
      'export PATH=/tmp',
      'which sub/cmd_a'
    ]);
    expect(output[3]).toMatch('which sub/cmd_a\r\nwhich: no sub/cmd_a command\r\n');
  });

  test('should not find missing file or directory using path', async ({ page }) => {
    const output = await shellLineSimpleN(page, [
      'which /tmp/cmd_a',
      'mkdir /tmp/cmd_a.js',
      'which /tmp/cmd_a'
    ]);
    expect(output[0]).toMatch('which /tmp/cmd_a\r\nwhich: no /tmp/cmd_a command\r\n');
    expect(output[2]).toMatch('which /tmp/cmd_a\r\nwhich: no /tmp/cmd_a command\r\n');
  });

  test('should use current directory for empty entry in PATH', async ({ page }) => {
    const output = await shellLineSimpleN(page, [
      'touch /tmp/cmd_a.js',
      'cd /tmp',
      'which cmd_a',
      'export PATH=/bin:',
      'which cmd_a'
    ]);
    expect(output[2]).toMatch('which cmd_a\r\nwhich: no cmd_a command\r\n');
    expect(output[4]).toMatch('which cmd_a\r\n./cmd_a.js\r\n');
  });

  test('should ignore missing directory in PATH', async ({ page }) => {
    const output = await shellLineSimpleN(page, [
      'touch /bin/cmd_a.js',
      'export PATH=/nonexistent:/bin',
      'which cmd_a'
    ]);
    expect(output[2]).toMatch('which cmd_a\r\n/bin/cmd_a.js\r\n');
  });

  test('should only find file using path if PATH is not set', async ({ page }) => {
    const output = await shellLineSimpleN(page, [
      'touch /bin/cmd_a.js',
      'unset PATH',
      'which cmd_a',
      'which /bin/cmd_a',
      'which ls'
    ]);
    expect(output[2]).toMatch('which cmd_a\r\nwhich: no cmd_a command\r\n');
    expect(output[3]).toMatch('which /bin/cmd_a\r\n/bin/cmd_a.js\r\n');
    expect(output[4]).toMatch('which ls\r\nls\r\n');
  });

  test('should find file using name that includes .js extension', async ({ page }) => {
    const output = await shellLineSimpleN(page, [
      'touch /bin/cmd_a.js',
      'which cmd_a.js',
      'which /bin/cmd_a.js',
      'cd /bin',
      'which ./cmd_a.js'
    ]);
    expect(output[1]).toMatch('which cmd_a.js\r\n/bin/cmd_a.js\r\n');
    expect(output[2]).toMatch('which /bin/cmd_a.js\r\n/bin/cmd_a.js\r\n');
    expect(output[4]).toMatch('which ./cmd_a.js\r\n./cmd_a.js\r\n');
  });

  test('should not add .js extension to name that already has it', async ({ page }) => {
    const output = await shellLineSimpleN(page, [
      'touch /bin/cmd_a.js.js',
      'which cmd_a.js',
      'which cmd_a.js.js'
    ]);
    expect(output[1]).toMatch('which cmd_a.js\r\nwhich: no cmd_a.js command\r\n');
    expect(output[2]).toMatch('which cmd_a.js.js\r\n/bin/cmd_a.js.js\r\n');
  });
});
