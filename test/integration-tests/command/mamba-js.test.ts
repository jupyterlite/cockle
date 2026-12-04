import { expect } from '@playwright/test';
import { test } from '../utils';

test.describe('mamba-js command', () => {
  // Installing a package is potentially slow and resource intensive, so only run on the non-coi
  // server and use just a single test for everything rather than many small tests.
  test.use({ baseURL: 'http://localhost:8000', supportsSAB: false });

  test('should install, use and remove package', async ({ page }) => {
    const ret = await page.evaluate(async () => {
      const { shell, output } = await globalThis.cockle.shellSetupEmpty();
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
});
