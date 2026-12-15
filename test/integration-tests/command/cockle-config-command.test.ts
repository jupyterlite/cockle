import { expect } from '@playwright/test';
import { describeCoiAndNonCoi, shellLineSimple, test } from '../utils';

describeCoiAndNonCoi('cockle-config command', () => {
  ['-v', '--version'].forEach(option => {
    test(`should show version using ${option}`, async ({ page }) => {
      const output = await shellLineSimple(page, `cockle-config ${option}`);
      expect(output).toMatch(/\r\ncockle \S+\r\n/);
    });
  });

  ['-h', '--help'].forEach(option => {
    test(`should show help using ${option}`, async ({ page }) => {
      const output = await shellLineSimple(page, `cockle-config ${option}`);
      // Match a few lines.
      expect(output).toMatch(/\r\n\s*-h.*display this help and exit\r\n/);
      expect(output).toMatch(/\r\n\s*-v.*show cockle version\r\n/);
      expect(output).toMatch(/\r\nsubcommands:\r\n/);
      expect(output).toMatch(/\r\n\s+module\s+Show information about one or more modules.\r\n/);
      expect(output).toMatch(/\r\n\s+stdin\s+Configure or show synchronous stdin settings.\r\n/);
    });
  });

  ['-w', '--worker'].forEach(option => {
    test(`should show worker using ${option}`, async ({ page, supportsSAB }) => {
      const output = await shellLineSimple(page, `cockle-config ${option}`);
      const worker = supportsSAB ? 'coincident' : 'comlink';
      expect(output).toMatch('\r\n' + worker + ' worker\r\n');
    });
  });

  test('should run stdin subcommand', async ({ page, supportsSAB }) => {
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

  test('should run stdin subcommand without service worker', async ({ page, supportsSAB }) => {
    test.skip(!supportsSAB, 'Neither SAB nor SW');
    const output = await shellLineSimple(page, 'cockle-config stdin', { noShellManager: true });
    const lines = output.split('\r\n');
    expect(lines.length).toBe(8);
    expect(lines[2]).toEqual('│ synchronous stdin   │ short name │ available │ enabled │');
    expect(lines[4]).toEqual('│ shared array buffer │ sab        │ yes       │ yes     │');
    expect(lines[5]).toEqual('│ service worker      │ sw         │           │         │');
  });

  test('should run package subcommand', async ({ page }) => {
    const output = await shellLineSimple(page, 'cockle-config package grep');
    const lines = output.split('\r\n');
    expect(lines.length).toBe(7);
    expect(lines[2]).toEqual(
      '│ package │ type │ version │ build string │ source                                 │'
    );
    // Build string is a hash and build number such as h84152e7_1.
    expect(lines[4]).toMatch(
      /^│ grep {4}│ wasm │ 3\.12 {4}│ h[0-9a-f]{7}_\d+ +│ https:\/\/prefix\.dev\/emscripten-forge\/6x │$/
    );

    const output1 = await shellLineSimple(page, 'cockle-config package xyz123');
    expect(output1).toMatch('\r\nError: Unknown package(s): xyz123\r\n');
  });

  test('should write table output to a pipe', async ({ page }) => {
    // Table borders are non-ASCII so check they are encoded as valid UTF-8 for wasm commands.
    const output = await shellLineSimple(page, 'cockle-config | grep package');
    expect(output).not.toMatch(/binary file matches/);
    expect(output).toMatch(/│ package\s+│ type\s+│ version\s+│ build string\s+│ source\s+│/);
    expect(output).toMatch(/│ module\s+│ package\s+│ cached\s+│/);
  });

  test('should run module subcommand', async ({ page }) => {
    const output = await shellLineSimple(page, 'cockle-config module fs');
    const lines = output.split('\r\n');
    expect(lines.length).toBe(7);
    expect(lines[2]).toEqual('│ module │ package   │ cached │');
    expect(lines[4]).toMatch('│ fs     │ cockle_fs │ yes    │');

    const output1 = await shellLineSimple(page, 'cockle-config module mm123');
    expect(output1).toMatch('\r\nError: Unknown module(s): mm123\r\n');
  });

  test('should run command subcommand', async ({ page }) => {
    const output = await shellLineSimple(page, 'cockle-config command history');
    const lines = output.split('\r\n');
    expect(lines.length).toBe(7);
    expect(lines[2]).toEqual('│ command │ module    │ package │ cached │');
    expect(lines[4]).toMatch('│ history │ <builtin> │');

    const output1 = await shellLineSimple(page, 'cockle-config command c987');
    expect(output1).toMatch('\r\nError: Unknown command(s): c987\r\n');
  });

  test('should filter on command type in command subcommand', async ({ page }) => {
    const output0 = await shellLineSimple(page, 'cockle-config command');
    expect(output0).toMatch(/│ clear\s+│ <builtin>\s+│/);
    expect(output0).toMatch(/│ js-tab\s+│ js-tab\s+│/);
    expect(output0).toMatch(/│ ls\s+│ coreutils\s+│/);

    const output1 = await shellLineSimple(page, 'cockle-config command --builtin');
    expect(output1).toMatch(/│ clear\s+│ <builtin>\s+│/);
    expect(output1).not.toMatch(/│ js-tab\s+│ js-tab\s+│/);
    expect(output1).not.toMatch(/│ ls\s+│ coreutils\s+│/);

    const output2 = await shellLineSimple(page, 'cockle-config command --javascript');
    expect(output2).not.toMatch(/│ clear\s+│ <builtin>\s+│/);
    expect(output2).toMatch(/│ js-tab\s+│ js-tab\s+│/);
    expect(output2).not.toMatch(/│ ls\s+│ coreutils\s+│/);

    const output3 = await shellLineSimple(page, 'cockle-config command --wasm');
    expect(output3).not.toMatch(/│ clear\s+│ <builtin>\s+│/);
    expect(output3).not.toMatch(/│ js-tab\s+│ js-tab\s+│/);
    expect(output3).toMatch(/│ ls\s+│ coreutils\s+│/);

    const output4 = await shellLineSimple(page, 'cockle-config command -j -b');
    expect(output4).toMatch(/│ clear\s+│ <builtin>\s+│/);
    expect(output4).toMatch(/│ js-tab\s+│ js-tab\s+│/);
    expect(output4).not.toMatch(/│ ls\s+│ coreutils\s+│/);
  });

  ['command', 'module', 'package', 'stdin'].forEach(subcommand => {
    ['-h', '--help'].forEach(option => {
      test(`should show help for ${subcommand} subcommand using ${option}`, async ({ page }) => {
        const output = await shellLineSimple(page, `cockle-config ${subcommand} ${option}`);
        expect(output).toMatch(/\r\n\s*-h.*display this help and exit\r\n/);
        expect(output).toMatch(/\r\n\s*-s.*simple output\r\n/);
        if (subcommand === 'command') {
          expect(output).toMatch(/\r\n\s*-b.*display only builtin commands\r\n/);
        }
        expect(output).not.toMatch(/show cockle version/);
        expect(output).not.toMatch(/\r\nsubcommands:\r\n/);
      });
    });
  });

  ['-s', '--simple'].forEach(option => {
    test(`should run stdin subcommand with simple output using ${option}`, async ({ page }) => {
      const output = await shellLineSimple(page, `cockle-config stdin ${option}`);
      expect(output).not.toMatch(/│/);
      expect(output).toMatch(/\r\nsynchronous stdin\s+short name\s+available\s+enabled\s*\r\n/);
      expect(output).toMatch(/\r\nshared array buffer\s+sab\s/);
      expect(output).toMatch(/\r\nservice worker\s+sw\s/);
    });

    test(`should run package subcommand with simple output using ${option}`, async ({ page }) => {
      const output = await shellLineSimple(page, `cockle-config package ${option} grep`);
      expect(output).not.toMatch(/│/);
      expect(output).toMatch(/\r\npackage\s+type\s+version\s+build string\s+source\s*\r\n/);
      expect(output).toMatch(/\r\ngrep\s+wasm\s+3\.12\s/);
    });

    test(`should run module subcommand with simple output using ${option}`, async ({ page }) => {
      const output = await shellLineSimple(page, `cockle-config module ${option} fs`);
      expect(output).not.toMatch(/│/);
      expect(output).toMatch(/\r\nmodule\s+package\s+cached\s*\r\n/);
      expect(output).toMatch(/\r\nfs\s+cockle_fs\s+yes\s*\r\n/);
    });

    test(`should run command subcommand with simple output using ${option}`, async ({ page }) => {
      const output = await shellLineSimple(page, `cockle-config command ${option} history`);
      expect(output).not.toMatch(/│/);
      expect(output).toMatch(/\r\ncommand\s+module\s+package\s+cached\s*\r\n/);
      expect(output).toMatch(/\r\nhistory\s+<builtin>\s+n\/a\s*\r\n/);
    });
  });

  test('should not write blank line before simple output of subcommand', async ({ page }) => {
    const output = await shellLineSimple(page, 'cockle-config module -s fs');
    expect(output).toMatch(/^cockle-config module -s fs\r\nmodule\s+package\s+cached\s*\r\n/);
  });

  test('should separate simple output of all sections using blank lines', async ({ page }) => {
    const output = await shellLineSimple(page, 'cockle-config -s');
    expect(output).not.toMatch(/│/);
    expect(output).toMatch(
      /^cockle-config -s\r\ncockle \S+\r\n\r\nsynchronous stdin\s+short name\s/
    );
    expect(output).toMatch(/\r\n\r\npackage\s+type\s+version\s+build string\s+source\s*\r\n/);
    expect(output).toMatch(/\r\n\r\nmodule\s+package\s+cached\s*\r\n/);
  });

  ['-s -v', '-sv', '-vs'].forEach(options => {
    test(`should show only version using ${options}`, async ({ page }) => {
      const output = await shellLineSimple(page, `cockle-config ${options}`);
      expect(output).toMatch(/\r\ncockle \S+\r\n/);
      expect(output).not.toMatch(/synchronous stdin/);
      expect(output).not.toMatch(/module/);
    });
  });

  ['-s -w', '-sw', '-ws'].forEach(options => {
    test(`should show only worker using ${options}`, async ({ page, supportsSAB }) => {
      const output = await shellLineSimple(page, `cockle-config ${options}`);
      const worker = supportsSAB ? 'coincident' : 'comlink';
      expect(output).toMatch('\r\n' + worker + ' worker\r\n');
      expect(output).not.toMatch(/\r\ncockle \S+\r\n/);
      expect(output).not.toMatch(/synchronous stdin/);
      expect(output).not.toMatch(/module/);
    });
  });

  test('should show all sections if simple specified more than once', async ({ page }) => {
    const output = await shellLineSimple(page, 'cockle-config -s -s');
    expect(output).not.toMatch(/│/);
    expect(output).toMatch(/\r\ncockle \S+\r\n/);
    expect(output).toMatch(/\r\nsynchronous stdin\s+short name\s/);
    expect(output).toMatch(/\r\nmodule\s+package\s+cached\s*\r\n/);
  });

  test('should combine boolean shortName arguments in command subcommand', async ({ page }) => {
    let output0 = await shellLineSimple(page, 'cockle-config command -j -b');
    output0 = output0.slice(output0.indexOf('\r\n'));

    const output1 = await shellLineSimple(page, 'cockle-config command -b -j');
    expect(output1.slice(output1.indexOf('\r\n'))).toEqual(output0);

    const output2 = await shellLineSimple(page, 'cockle-config command -bj');
    expect(output2.slice(output2.indexOf('\r\n'))).toEqual(output0);

    const output3 = await shellLineSimple(page, 'cockle-config command -jb');
    expect(output3.slice(output3.indexOf('\r\n'))).toEqual(output0);
  });
});
