import { expect } from '@playwright/test';
import { describeCoiAndNonCoi, shellLineSimple, shellLineSimpleN, test } from '../utils';

describeCoiAndNonCoi('lua command', () => {
  test('should write to stdout', async ({ page }) => {
    const output = await shellLineSimple(page, 'lua -v');
    expect(output).toMatch(/Lua \d+\.\d+\.\d+ {2}Copyright \(C\) 1994-202\d Lua.org, PUC-Rio/);
  });

  test('should run lua script', async ({ page }) => {
    const options = {
      initialFiles: {
        'factorial.lua':
          'function factorial(n)\n' +
          '  if n == 0 then\n' +
          '    return 1\n' +
          '  else\n' +
          '    return n * factorial(n-1)\n' +
          '  end\n' +
          'end\n' +
          'print(factorial(tonumber(arg[1])))\n'
      }
    };
    const output = await shellLineSimpleN(
      page,
      ['lua factorial.lua 1', 'lua factorial.lua 3', 'lua factorial.lua 5'],
      options
    );
    expect(output[0]).toMatch(/^lua factorial.lua 1\r\n1\r\n/);
    expect(output[1]).toMatch(/^lua factorial.lua 3\r\n6\r\n/);
    expect(output[2]).toMatch(/^lua factorial.lua 5\r\n120\r\n/);
  });

  test('should run bytecode compiled using luac', async ({ page }) => {
    const options = { initialFiles: { 'hello.lua': 'print("hello")\n' } };
    const output = await shellLineSimpleN(
      page,
      ['luac -o hello.luac hello.lua', 'lua hello.luac'],
      options
    );
    expect(output[1]).toMatch(/^lua hello.luac\r\nhello\r\n/);
  });

  test('should write to file', async ({ page }) => {
    const options = {
      initialFiles: {
        'write.lua': 'local f = io.open("out.txt", "w")\nf:write("hello\\n")\nf:close()\n'
      }
    };
    const output = await shellLineSimpleN(page, ['lua write.lua', 'cat out.txt'], options);
    expect(output[1]).toMatch(/^cat out.txt\r\nhello\r\n/);
  });

  test('should return exit code and write error to stderr', async ({ page }) => {
    const options = {
      initialFiles: {
        'exit.lua': 'os.exit(3)\n',
        'error.lua': 'error("oops")\n'
      }
    };
    const output = await shellLineSimpleN(
      page,
      ['lua exit.lua', 'echo $?', 'lua error.lua', 'echo $?'],
      options
    );
    expect(output[1]).toMatch(/^echo \$\?\r\n3\r\n/);
    expect(output[2]).toMatch(/^lua error.lua\r\nlua: error.lua:1: oops\r\n/);
    expect(output[3]).toMatch(/^echo \$\?\r\n1\r\n/);
  });

  test('should read script from stdin via pipe', async ({ page }) => {
    const output = await shellLineSimple(page, "echo 'print(1+2)' | lua -");
    expect(output).toMatch(/^echo 'print\(1\+2\)' \| lua -\r\n3\r\n/);
  });
});
