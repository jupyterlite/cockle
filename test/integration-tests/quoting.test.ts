import { expect } from '@playwright/test';
import { describeCoiAndNonCoi, shellLineSimpleN, test } from './utils';

describeCoiAndNonCoi('quoting', () => {
  test('should treat quoted and escaped operators as words', async ({ page }) => {
    const output = await shellLineSimpleN(page, [
      'echo ";"',
      'echo "|"',
      'echo "&&"',
      'echo a\\|b',
      'echo a\\ b'
    ]);
    expect(output[0]).toMatch('echo ";"\r\n;\r\n');
    expect(output[1]).toMatch('echo "|"\r\n|\r\n');
    expect(output[2]).toMatch('echo "&&"\r\n&&\r\n');
    expect(output[3]).toMatch('echo a\\|b\r\na|b\r\n');
    expect(output[4]).toMatch('echo a\\ b\r\na b\r\n');
  });

  test('should separate operators from quoted or escaped commands', async ({ page }) => {
    const output = await shellLineSimpleN(page, ['echo piped|"cat"', 'echo first;\\echo second']);
    expect(output[0]).toMatch('piped\r\n');
    expect(output[1]).toMatch('first\r\nsecond\r\n');
  });

  test('should redirect to an escaped word after whitespace', async ({ page }) => {
    const output = await shellLineSimpleN(page, ['echo redirected > \\out; cat out']);
    expect(output[0]).toMatch('redirected\r\n');
  });

  test('should not expand aliases after quoted operators', async ({ page }) => {
    const output = await shellLineSimpleN(page, ['echo "a|" ll', 'll'], {
      aliases: { ll: 'echo expanded' }
    });
    expect(output[0]).toMatch('a| ll\r\n');
    expect(output[1]).toMatch('expanded\r\n');
  });

  test('should stop variable names at empty quotes', async ({ page }) => {
    const output = await shellLineSimpleN(page, ['export A=x; export AB=y', 'echo $A""B "$A"""B']);
    expect(output[1]).toMatch('xB xB\r\n');
  });

  test('should run a command ending with an escaped operator', async ({ page }) => {
    const output = await shellLineSimpleN(page, ['echo a\\|', 'echo a\\ ']);
    expect(output[0]).toMatch('echo a\\|\r\na|\r\n');
    expect(output[0]).not.toMatch('> ');
    expect(output[1]).toMatch('echo a\\ \r\na \r\n');
  });

  test('should treat a quoted redirection or here document operator as a word', async ({
    page
  }) => {
    const output = await shellLineSimpleN(page, ['echo "2>"', 'echo "<<"', 'echo ">"']);
    expect(output[0]).toMatch('echo "2>"\r\n2>\r\n');
    expect(output[1]).toMatch('echo "<<"\r\n<<\r\n');
    expect(output[1]).not.toMatch('> ');
    expect(output[2]).toMatch('echo ">"\r\n>\r\n');
  });

  test('should support an escaped quote inside double quotes', async ({ page }) => {
    const output = await shellLineSimpleN(page, ['echo "a\\"b"', 'echo a\\\\b']);
    expect(output[0]).toMatch('a"b\r\n');
    expect(output[1]).toMatch('a\\b\r\n');
  });
});
