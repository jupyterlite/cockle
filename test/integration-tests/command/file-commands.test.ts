import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { describeCoiAndNonCoi, shellInputsSimple, shellLineSimpleN, test } from '../utils';

const sampleCommands = path.resolve(__dirname, '..', '..', '..', 'sample-commands');

// JavaScript command that is copied into the file system using a name that is not in the
// CommandRegistry.
const jsTest = fs.readFileSync(path.join(sampleCommands, 'util-js', 'lib', 'js-test.js'), 'utf8');

// JavaScript command with tab completion that is copied into the file system as fs-tab.
const jsTab = fs.readFileSync(path.join(sampleCommands, 'util-js', 'lib', 'js-tab.js'), 'utf8');
const fsTabOptions = { initialFiles: { '/bin/fs-tab.js': jsTab } };

// WebAssembly command that is copied into the file system using a name that is not in the
// CommandRegistry. The .wasm file is base64 encoded so that it can be passed to the page.
const wasmDirectory = path.join(sampleCommands, 'util-wasm', 'wasm');
const wasmTestJs = fs.readFileSync(path.join(wasmDirectory, 'wasm-test.js'), 'utf8');
const wasmTestWasm = fs.readFileSync(path.join(wasmDirectory, 'wasm-test.wasm')).toString('base64');

// WebAssembly command that reads a file that is preloaded from its .data file.
const wasmDataJs = fs.readFileSync(path.join(wasmDirectory, 'wasm-data.js'), 'utf8');
const wasmDataWasm = fs.readFileSync(path.join(wasmDirectory, 'wasm-data.wasm')).toString('base64');
const wasmDataData = fs.readFileSync(path.join(wasmDirectory, 'wasm-data.data')).toString('base64');

/**
 * Run lines in a shell that has the WebAssembly command fs-wasm-test in the specified directory of
 * the file system, returning the output and exit code of each line.
 */
async function wasmShellLines(
  page: Page,
  lines: string[],
  directory: string = '/bin',
  includeWasmFile: boolean = true
): Promise<[string, number][]> {
  return await page.evaluate(
    async ({ lines, directory, includeWasmFile, wasmTestJs, wasmTestWasm }) => {
      const initialFiles: Record<string, string | Uint8Array> = {
        [`${directory}/fs-wasm-test.js`]: wasmTestJs
      };
      if (includeWasmFile) {
        initialFiles[`${directory}/fs-wasm-test.wasm`] = Uint8Array.from(atob(wasmTestWasm), c =>
          c.charCodeAt(0)
        );
      }
      const { shell, output } = await globalThis.cockle.shellSetupEmpty({ initialFiles });
      const ret: [string, number][] = [];
      for (const line of lines) {
        await shell.inputLine(line);
        ret.push([output.textAndClear(), await shell.exitCode()]);
      }
      return ret;
    },
    { lines, directory, includeWasmFile, wasmTestJs, wasmTestWasm }
  );
}

/**
 * Run lines in a shell that has the WebAssembly command fs-wasm-data, which uses a .data file, in
 * the specified directory of the file system, returning the output and exit code of each line.
 */
async function wasmDataShellLines(
  page: Page,
  lines: string[],
  directory: string = '/bin',
  includeDataFile: boolean = true
): Promise<[string, number][]> {
  return await page.evaluate(
    async ({ lines, directory, includeDataFile, wasmDataJs, wasmDataWasm, wasmDataData }) => {
      const toBytes = (base64: string) => Uint8Array.from(atob(base64), c => c.charCodeAt(0));
      const initialFiles: Record<string, string | Uint8Array> = {
        [`${directory}/fs-wasm-data.js`]: wasmDataJs,
        [`${directory}/fs-wasm-data.wasm`]: toBytes(wasmDataWasm)
      };
      if (includeDataFile) {
        initialFiles[`${directory}/fs-wasm-data.data`] = toBytes(wasmDataData);
      }
      const { shell, output } = await globalThis.cockle.shellSetupEmpty({ initialFiles });
      const ret: [string, number][] = [];
      for (const line of lines) {
        await shell.inputLine(line);
        ret.push([output.textAndClear(), await shell.exitCode()]);
      }
      return ret;
    },
    { lines, directory, includeDataFile, wasmDataJs, wasmDataWasm, wasmDataData }
  );
}

// Minimal JavaScript command.
const jsOther = `var Module = (function (exports) {
  async function run(context) {
    context.stdout.write('Other command\\n');
    return 0;
  }
  exports.run = run;
  return exports;
})({});
`;

describeCoiAndNonCoi('JavaScript command in file system', () => {
  test('should write to stdout', async ({ page }) => {
    const output = await shellLineSimpleN(page, ['fs-test stdout'], {
      initialFiles: { '/bin/fs-test.js': jsTest }
    });
    expect(output[0]).toMatch('fs-test stdout\r\nOutput line 1\r\nOutput line 2\r\n');
  });

  test('should pass name and arguments', async ({ page }) => {
    const output = await shellLineSimpleN(page, ['fs-test name stdout'], {
      initialFiles: { '/bin/fs-test.js': jsTest }
    });
    expect(output[0]).toMatch('fs-test name stdout\r\nfs-test\r\nOutput line 1\r\n');
  });

  test('should run using name that includes .js extension', async ({ page }) => {
    const output = await shellLineSimpleN(page, ['fs-test.js name', '/bin/fs-test.js name'], {
      initialFiles: { '/bin/fs-test.js': jsTest }
    });
    expect(output[0]).toMatch('fs-test.js name\r\nfs-test.js\r\n');
    expect(output[1]).toMatch('/bin/fs-test.js name\r\n/bin/fs-test.js\r\n');
  });

  test('should return exit code', async ({ page }) => {
    const exitCodes = await page.evaluate(async jsTest => {
      const { shell } = await globalThis.cockle.shellSetupEmpty({
        initialFiles: { '/bin/fs-test.js': jsTest }
      });
      await shell.inputLine('fs-test');
      const ret = [await shell.exitCode()];
      await shell.inputLine('fs-test exitCode');
      ret.push(await shell.exitCode());
      return ret;
    }, jsTest);
    expect(exitCodes).toEqual([0, 1]);
  });

  test('should report error and exit code if command throws', async ({ page }) => {
    const output = await page.evaluate(async fsTabOptions => {
      const { shell, output } = await globalThis.cockle.shellSetupEmpty(fsTabOptions);
      await shell.inputLine('fs-tab throw');
      return [await shell.exitCode(), output.text];
    }, fsTabOptions);
    expect(output[0]).toEqual(126);
    expect(output[1]).toMatch('Error: This is an error thrown by javascript command fs-tab');
  });

  test('should run using absolute and relative paths', async ({ page }) => {
    const output = await shellLineSimpleN(
      page,
      ['/tmp/fs-test name', 'cd /tmp', './fs-test name', 'cd /bin', '../tmp/fs-test name'],
      { initialFiles: { '/tmp/fs-test.js': jsTest } }
    );
    expect(output[0]).toMatch('/tmp/fs-test name\r\n/tmp/fs-test\r\n');
    expect(output[2]).toMatch('./fs-test name\r\n./fs-test\r\n');
    expect(output[4]).toMatch('../tmp/fs-test name\r\n../tmp/fs-test\r\n');
  });

  test('should run in preference to registered command', async ({ page }) => {
    const output = await shellLineSimpleN(page, ['ls stdout'], {
      initialFiles: { '/bin/ls.js': jsTest }
    });
    expect(output[0]).toMatch('ls stdout\r\nOutput line 1\r\nOutput line 2\r\n');
  });

  test('should fail to load file that is not a command', async ({ page }) => {
    const output = await shellLineSimpleN(page, ['touch /bin/empty.js', 'empty']);
    expect(output[1]).toMatch("'empty': cannot load command");
  });

  test('should fail to load file that throws when it is imported', async ({ page }) => {
    const output = await shellLineSimpleN(page, ['fs-error'], {
      initialFiles: { '/bin/fs-error.js': 'this is not valid JavaScript' }
    });
    expect(output[0]).toMatch("'fs-error': cannot load command");
  });

  test('should run new contents of file that has changed', async ({ page }) => {
    const output = await shellLineSimpleN(
      page,
      ['fs-test stdout', 'cp /tmp/other.js /bin/fs-test.js', 'fs-test stdout'],
      { initialFiles: { '/bin/fs-test.js': jsTest, '/tmp/other.js': jsOther } }
    );
    expect(output[0]).toMatch('fs-test stdout\r\nOutput line 1\r\nOutput line 2\r\n');
    expect(output[2]).toMatch('fs-test stdout\r\nOther command\r\n');
  });
});

describeCoiAndNonCoi('WebAssembly command in file system', () => {
  test('should write to stdout', async ({ page }) => {
    const output = await wasmShellLines(page, ['fs-wasm-test stdout']);
    expect(output[0][0]).toMatch('fs-wasm-test stdout\r\nOutput line 1\r\nOutput line 2\r\n');
  });

  test('should be passed command name', async ({ page }) => {
    const output = await wasmShellLines(page, ['fs-wasm-test name']);
    expect(output[0][0]).toMatch('fs-wasm-test name\r\nfs-wasm-test\r\n');
  });

  test('should return exit code', async ({ page }) => {
    const output = await wasmShellLines(page, ['fs-wasm-test', 'fs-wasm-test exitCode']);
    expect(output[0][1]).toBe(0);
    expect(output[1][1]).toBe(1);
  });

  test('should read from named file', async ({ page }) => {
    const output = await wasmShellLines(page, [
      'echo abcdefghij0123456789 > readfile.txt',
      'fs-wasm-test readfile'
    ]);
    expect(output[1][0]).toMatch('\r\nabcdefghij0123456789\r\n');
  });

  test('should run using absolute and relative paths', async ({ page }) => {
    const output = await wasmShellLines(
      page,
      ['/tmp/fs-wasm-test stdout', 'cd /tmp', './fs-wasm-test stdout'],
      '/tmp'
    );
    expect(output[0][0]).toMatch('/tmp/fs-wasm-test stdout\r\nOutput line 1\r\n');
    expect(output[2][0]).toMatch('./fs-wasm-test stdout\r\nOutput line 1\r\n');
  });

  test('should fail to load if .wasm file is missing', async ({ page }) => {
    const output = await wasmShellLines(page, ['fs-wasm-test stdout'], '/bin', false);
    expect(output[0][0]).toMatch("'fs-wasm-test': cannot load command");
  });

  test('should fail to load JavaScript command that has a .wasm file', async ({ page }) => {
    const output = await shellLineSimpleN(page, ['fs-other'], {
      initialFiles: { '/bin/fs-other.js': jsOther, '/bin/fs-other.wasm': '' }
    });
    expect(output[0]).toMatch("'fs-other': cannot load command");
  });
});

describeCoiAndNonCoi('WebAssembly command with .data file in file system', () => {
  test('should read file that is preloaded from .data file', async ({ page }) => {
    const output = await wasmDataShellLines(page, ['fs-wasm-data']);
    expect(output[0][0]).toMatch('fs-wasm-data\r\nContents of preloaded data file\r\n');
    expect(output[0][1]).toBe(0);
  });

  test('should read file that is preloaded from .data file using path', async ({ page }) => {
    const output = await wasmDataShellLines(page, ['cd /bin', '../tmp/fs-wasm-data'], '/tmp');
    expect(output[1][0]).toMatch('../tmp/fs-wasm-data\r\nContents of preloaded data file\r\n');
    expect(output[1][1]).toBe(0);
  });

  test('should fail to load if .data file is missing', async ({ page }) => {
    const output = await wasmDataShellLines(page, ['fs-wasm-data'], '/bin', false);
    expect(output[0][0]).toMatch("'fs-wasm-data': cannot load command");
    expect(output[0][0]).not.toMatch('Unable to open file');
  });
});

describeCoiAndNonCoi('tab complete command in file system', () => {
  test('should complete command name', async ({ page }) => {
    expect(await shellInputsSimple(page, 'fs-t\t'.split(''), fsTabOptions)).toEqual('fs-tab ');
  });

  test('should show command name with other possibles', async ({ page }) => {
    const options = { initialFiles: { '/bin/ec-file.js': jsTab } };
    expect(await shellInputsSimple(page, 'ec\t'.split(''), options)).toMatch(
      /^ec\r\nec-file {2}echo\r\n/
    );
  });

  test('should not complete name of file that is not a .js file', async ({ page }) => {
    const options = { initialFiles: { '/bin/fs-other.txt': '' } };
    expect(await shellInputsSimple(page, 'fs-o\t'.split(''), options)).toEqual('fs-o');
  });

  test('should complete command name that is also a registered command', async ({ page }) => {
    // If the name is not deduplicated there are two possibles, so no space is appended.
    const options = { initialFiles: { '/bin/js-tab.js': jsTab } };
    expect(await shellInputsSimple(page, 'js-ta\t'.split(''), options)).toEqual('js-tab ');
  });

  test('should complete command name if PATH includes missing directory', async ({ page }) => {
    const options = { ...fsTabOptions, environment: { PATH: '/nonexistent:/bin' } };
    expect(await shellInputsSimple(page, 'fs-t\t'.split(''), options)).toEqual('fs-tab ');
  });

  test('should complete command name as argument of which', async ({ page }) => {
    expect(await shellInputsSimple(page, 'which fs-t\t'.split(''), fsTabOptions)).toEqual(
      'which fs-tab '
    );
  });

  test('should complete command that is a path', async ({ page }) => {
    expect(await shellInputsSimple(page, '/bin/fs-t\t'.split(''), fsTabOptions)).toEqual(
      '/bin/fs-tab.js '
    );
  });

  test('should show all positional arguments', async ({ page }) => {
    const output = await shellInputsSimple(page, 'fs-tab \t'.split(''), fsTabOptions);
    const lines = output.split('\r\n');
    expect(lines[1]).toEqual('color        name         shellId      stderr       stdout');
    expect(lines[2]).toEqual('environment  onsignal     size         stdin        throw');
    expect(lines[3]).toEqual('exitCode     readfile     sleep        stdinchar    writefile');
  });

  test('should match the single possible starting with letter w', async ({ page }) => {
    expect(await shellInputsSimple(page, 'fs-tab w\t'.split(''), fsTabOptions)).toMatch(
      /^fs-tab writefile $/
    );
  });

  test('should complete common start string st', async ({ page }) => {
    expect(await shellInputsSimple(page, 'fs-tab st\t'.split(''), fsTabOptions)).toMatch(
      /^fs-tab std$/
    );
  });

  test('should show all possibles starting with std', async ({ page }) => {
    expect(await shellInputsSimple(page, 'fs-tab std\t'.split(''), fsTabOptions)).toMatch(
      /^fs-tab std\r\nstderr {5}stdin {6}stdinchar {2}stdout\r\n/
    );
  });

  test('should complete arguments of command that is a path', async ({ page }) => {
    expect(await shellInputsSimple(page, '/bin/fs-tab.js w\t'.split(''), fsTabOptions)).toMatch(
      /^\/bin\/fs-tab.js writefile $/
    );
  });

  test('should not complete arguments of command without tab completion', async ({ page }) => {
    // There are files that would match if filenames were completed.
    const options = { initialFiles: { '/bin/fs-other.js': jsOther } };
    expect(await shellInputsSimple(page, 'fs-other fi\t'.split(''), options)).toEqual(
      'fs-other fi'
    );
  });

  test('should complete filenames for WebAssembly command', async ({ page }) => {
    // Tab completion only needs the .wasm file to exist, its contents are not used.
    const options = {
      initialFiles: { '/bin/fs-wasm-test.js': wasmTestJs, '/bin/fs-wasm-test.wasm': '' }
    };
    expect(await shellInputsSimple(page, 'fs-wasm-test fi\t'.split(''), options)).toMatch(
      /^fs-wasm-test file$/
    );
  });
});
