import { expect } from '@playwright/test';
import { test } from '../utils';

test.describe('mamba-js command', () => {
  // Installing a package is potentially slow and resource intensive, so only run on the non-coi
  // server and use just a single test for everything rather than many small tests.
  test.use({ baseURL: 'http://localhost:8000', supportsSAB: false });

  test('should register', async ({ page }) => {
    const output = await page.evaluate(async () => {
      const { javaScriptCommands, shellSetupEmpty } = globalThis.cockle;
      const { shell, output } = await shellSetupEmpty({ javaScriptCommands });
      await shell.inputLine('cockle-config command mamba-js');
      const out0 = output.textAndClear();
      await shell.inputLine('cockle-config module mamba-js');
      return [out0, output.text];
    });
    expect(output[0]).toMatch('│ mamba-js │ mamba-js │ <javascript> │');
    expect(output[1]).toMatch('│ mamba-js │ <javascript> │');
  });

  test('should be cached after it is first run', async ({ page }) => {
    const output = await page.evaluate(async () => {
      const { javaScriptCommands, shellSetupEmpty } = globalThis.cockle;
      const { shell, output } = await shellSetupEmpty({ javaScriptCommands });
      await shell.inputLine('cockle-config module mamba-js');
      const out0 = output.textAndClear();
      await shell.inputLine('mamba-js --version');
      output.textAndClear();
      await shell.inputLine('cockle-config module mamba-js');
      return [out0, output.text];
    });
    expect(output[0]).toMatch('│ mamba-js │ <javascript> │        │');
    expect(output[1]).toMatch('│ mamba-js │ <javascript> │ yes    │');
  });

  test('should report error if cannot load from url', async ({ page }) => {
    const [output, exitCode] = await page.evaluate(async () => {
      const { javaScriptCommands, shellSetupEmpty } = globalThis.cockle;
      const { name, url } = javaScriptCommands[0];
      const { shell, output } = await shellSetupEmpty({
        javaScriptCommands: [{ name, url: url.replace('mamba-js.js', 'missing.js') }]
      });
      await shell.inputLine('mamba-js --version');
      const ret: [string, number] = [output.text, await shell.exitCode()];
      return ret;
    });
    expect(output).toMatch("'mamba-js': cannot load command");
    expect(output).not.toMatch('NetworkError');
    expect(exitCode).toBe(127);
  });

  test('should install, use and remove command package', async ({ page }) => {
    const ret = await page.evaluate(async () => {
      const { javaScriptCommands, shellSetupEmpty } = globalThis.cockle;
      const { shell, output } = await shellSetupEmpty({ javaScriptCommands });
      const lines = [
        'mamba-js --version',
        'mamba-js install gzip',
        'mamba-js list',
        'echo some text to compress > file.txt',
        'md5sum file.txt',
        'gzip file.txt',
        'ls',
        'base64 file.txt.gz',
        'gzip -d file.txt.gz',
        'md5sum file.txt',
        'mamba-js remove gzip',
        'mamba-js list',
        'gzip --version'
      ];
      const ret: [number, string][] = [];
      for (const line of lines) {
        await shell.inputLine(line);
        ret.push([await shell.exitCode(), output.textAndClear()]);
      }
      return ret;
    });

    const exitCodes = ret.map(([exitCode]) => exitCode);
    const output = ret.map(([, text]) => text);

    // All commands succeed except the final gzip, which has been removed.
    expect(exitCodes).toEqual([...Array(exitCodes.length - 1).fill(0), 127]);

    expect(output[0]).toMatch(
      /mamba-js using @emscripten-forge\/mambajs \d+\.\d+\.\d+ and @emscripten-forge\/untarjs \d+\.\d+\.\d+\r\n/
    );

    // Install and list.
    expect(output[1]).toMatch(/\+ gzip/);
    expect(output[2]).toMatch(/gzip/);

    // Compressed file replaces the original and starts with the gzip magic bytes 1f 8b 08.
    expect(output[6]).toMatch(/\r\nfile\.txt\.gz\r\n/);
    expect(output[7]).toMatch(/\r\nH4sI/);

    // Decompressed file is the same as the original.
    const md5sum = output[4].split('\r\n')[1];
    expect(md5sum).toMatch(/^[0-9a-f]{32} {2}file\.txt$/);
    expect(output[9].split('\r\n')[1]).toEqual(md5sum);

    // Remove, after which the package is no longer listed and the command no longer exists.
    expect(output[11]).not.toMatch(/gzip/);
    expect(output[12]).toMatch(/command not found/);
  });

  test('should install and remove python packages and top-level directory', async ({ page }) => {
    const ret = await page.evaluate(async () => {
      const { javaScriptCommands, shellSetupEmpty } = globalThis.cockle;
      const { shell, output } = await shellSetupEmpty({ javaScriptCommands });
      const lines = [
        'ls /',
        'stat -c %a /lib',
        'stat -c %a /sysconfigdata',
        'mamba-js install numpy',
        'stat -c %a /lib /sysconfigdata',
        'find /lib -name "_multiarray_umath.cpython-*.so"',
        'mamba-js install contourpy six',
        'find /lib -name "_contourpy.cpython-*.so"', // wasm package.
        'find /lib -name six.py', // noarch package.
        'stat -c %a /site-packages',
        'mamba-js remove numpy contourpy six',
        'ls /'
      ];
      const ret: [number, string][] = [];
      for (const line of lines) {
        await shell.inputLine(line);
        ret.push([await shell.exitCode(), output.textAndClear()]);
      }
      return ret;
    });

    const exitCodes = ret.map(([exitCode]) => exitCode);
    const output = ret.map(([, text]) => text);

    // All commands succeed except the stat of /sysconfigdata before it exists, and of /site-packages
    // which must not exist.
    expect(exitCodes).toEqual([0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0]);

    // Before install, /lib exists with top-level directory permissions but /sysconfigdata does not.
    expect(output[1]).toMatch(/\r\n770\r\n/);
    expect(output[2]).toMatch(/No such file or directory/);

    // Installing numpy also installs python, which creates the new top-level directory
    // /sysconfigdata with the same permissions as /lib, which are unchanged.
    expect(output[3]).toMatch(/\+ numpy/);
    expect(output[4]).toMatch(/\r\n770\r\n770\r\n/);
    expect(output[5]).toMatch(
      /\r\n\/lib\/python\d+\.\d+\/site-packages\/numpy\/_core\/_multiarray_umath\..*\.so\r\n/
    );

    // contourpy is a wasm package, which is installed directly in python's site-packages.
    expect(output[6]).toMatch(/\+ contourpy/);
    expect(output[7]).toMatch(
      /\r\n\/lib\/python\d+\.\d+\/site-packages\/contourpy\/_contourpy\..*\.so\r\n/
    );

    // six is a noarch package, which mambajs has to relocate to python's site-packages.
    expect(output[6]).toMatch(/\+ six/);
    expect(output[8]).toMatch(/\r\n\/lib\/python\d+\.\d+\/site-packages\/six\.py\r\n/);
    expect(output[9]).toMatch(/No such file or directory/);

    // Removing all packages removes the top-level directories that mamba-js created, but not those
    // that already existed such as /lib.
    expect(output[11]).toEqual(output[0]);
  });
});
