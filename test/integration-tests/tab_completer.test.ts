import { expect } from '@playwright/test';
import { describeCoiAndNonCoi, shellInputsSimple, shellInputsSimpleN, test } from './utils';
import { keys } from '../serve/keys';

describeCoiAndNonCoi('TabCompleter', () => {
  test.describe('tab complete commands', () => {
    test('should complete ec', async ({ page }) => {
      expect(await shellInputsSimple(page, ['e', 'c', '\t'])).toEqual('echo ');
    });

    test('should ignore leading whitespace', async ({ page }) => {
      expect(await shellInputsSimple(page, [' ', 'e', 'c', '\t'])).toEqual(' echo ');
    });

    test('should ignore leading whitespace x2', async ({ page }) => {
      expect(await shellInputsSimple(page, [' ', ' ', 'e', 'c', '\t'])).toEqual('  echo ');
    });

    test('should show tab completion possibles', async ({ page }) => {
      expect(await shellInputsSimple(page, ['e', '\t'])).toMatch(
        /^e\r\necho {4}env {5}exit {4}export {2}expr\r\n/
      );
    });

    test('should do nothing on unknown command', async ({ page }) => {
      expect(await shellInputsSimple(page, ['u', 'n', 'k', '\t'])).toEqual('unk');
    });

    test('should arrange in columns', async ({ page }) => {
      const output = await page.evaluate(async () => {
        const { shell, output } = await globalThis.cockle.shellSetupEmpty();
        await shell.setSize({ rows: 40, columns: 10 });
        await shell.input('t');
        await shell.input('\t');
        const ret0 = output.textAndClear();

        await shell.setSize({ rows: 40, columns: 20 });
        await shell.input('\t');
        const ret1 = output.textAndClear();
        return [ret0, ret1];
      });
      expect(output[0]).toMatch(/^t\r\ntail\r\ntee\r\ntouch\r\ntr\r\ntree\r\ntrue\r\ntty\r\n/);
      expect(output[1]).toMatch(/^\r\ntail {3}tree\r\ntee {4}true\r\ntouch {2}tty/);
    });

    test('should add common startsWith', async ({ page }) => {
      const output = await shellInputsSimpleN(page, [['s', 'h', '\t'], ['\t']]);
      expect(output[0]).toEqual('sha');
      expect(output[1]).toMatch(/sha1sum {4}sha224sum {2}sha256sum {2}sha384sum {2}sha512sum/);
    });

    test('should include aliases', async ({ page }) => {
      expect(await shellInputsSimple(page, ['l', '\t'])).toMatch(
        /^l\r\nless {5}ll {7}ln {7}logname {2}ls {7}lua {6}luac\r\n/
      );
    });

    test('should not complete when the whole word is not a command', async ({ page }) => {
      const { enter, leftArrow, tab } = keys;
      // Cursor is before the final `X` so the whole word is `ecX` which is not a command.
      const output = await shellInputsSimpleN(page, [['e', 'c', 'X', leftArrow, tab], [enter]]);
      expect(output[0]).toEqual('ecX\x1b[1D');
      expect(output[1]).toMatch(/^\r\nError: 'ecX': command not found\r\n/);
    });

    test('should complete whole word with cursor not at end of command line', async ({ page }) => {
      const { enter, leftArrow, tab } = keys;
      // Cursor is inside the word `echo` which is already a complete command, so only the
      // separating space is added at the end of the command line.
      const output = await shellInputsSimpleN(page, [
        ['e', 'c', 'h', 'o', leftArrow, leftArrow],
        [tab],
        [enter]
      ]);
      expect(output[1]).toEqual('ho ');
      expect(output[2]).toMatch(/^\r\n\r\n/);
    });

    test('should complete whole word before text following the cursor', async ({ page }) => {
      const { enter, leftArrow, tab } = keys;
      // `echo` followed by ` ho`: the word at the cursor is `ec` and is completed to `echo`,
      // leaving the text after the cursor unchanged.
      const output = await shellInputsSimpleN(page, [
        ['e', 'c', ' ', 'h', 'o', leftArrow, leftArrow, leftArrow],
        [tab],
        [enter]
      ]);
      expect(output[1]).toEqual('ho ho\x1b[3D');
      expect(output[2]).toMatch(/^\r\nho\r\n/);
    });
  });

  test.describe('tab complete filenames', () => {
    test('should do nothing with unrecognised filename', async ({ page }) => {
      expect(await shellInputsSimple(page, ['l', 's', ' ', 'z', '\t'])).toEqual('ls z');
    });

    test('should show tab completion possibles', async ({ page }) => {
      const output = await shellInputsSimple(page, ['l', 's', ' ', 'f', 'i', 'l', 'e', '\t']);
      expect(output).toMatch(/^ls file\r\nfile1 {2}file2\r\n/);
    });

    test('should add common startsWith', async ({ page }) => {
      expect(await shellInputsSimple(page, ['l', 's', ' ', 'f', '\t'])).toEqual('ls file');
    });

    test('should complete single filename, adding trailing space', async ({ page }) => {
      const output = await shellInputsSimple(page, ['l', 's', ' ', 'f', 'i', 'l', 'e', '1', '\t']);
      expect(output).toEqual('ls file1 ');
    });

    test('should complete single directory, adding trailing slash', async ({ page }) => {
      // Relative path
      const output = await shellInputsSimple(page, ['l', 's', ' ', 'd', '\t']);
      expect(output).toEqual('ls dirA/');

      // Absolute path
      const output1 = await shellInputsSimple(page, ['l', 's', ' ', '/', 'd', 'r', '\t']);
      expect(output1).toEqual('ls /drive/');

      // Absolute nested path
      const output2 = await shellInputsSimple(page, [
        'l',
        's',
        ' ',
        '/',
        'd',
        'r',
        'i',
        'v',
        'e',
        '/',
        'd',
        '\t'
      ]);
      expect(output2).toEqual('ls /drive/dirA/');
    });

    test('should list contents if match directory with trailing slash', async ({ page }) => {
      const output = await shellInputsSimple(page, [
        'l',
        's',
        ' ',
        '/',
        'd',
        'r',
        'i',
        'v',
        'e',
        '/',
        '\t'
      ]);
      expect(output).toMatch(/^ls \/drive\/\r\ndirA\/ {2}file1 {2}file2\r\n/);
      expect(output).toMatch(/ls \/drive\/$/);
    });

    test('should support . for current directory', async ({ page }) => {
      const output = await shellInputsSimple(page, ['l', 's', ' ', '.', '\t']);
      expect(output).toMatch('ls .\r\n../  ./\r\n');
      expect(output).toMatch(/ls .$/);
    });

    test('should support . followed by partial match in current directory', async ({ page }) => {
      const output = await shellInputsSimple(page, [
        'l',
        's',
        ' ',
        '.',
        '/',
        'f',
        'i',
        'l',
        'e',
        '\t'
      ]);
      expect(output).toMatch('ls ./file\r\nfile1  file2\r\n');
      expect(output).toMatch(/ls .\/file$/);
    });

    test('should support .. for parent directory', async ({ page }) => {
      const output = await shellInputsSimple(page, ['l', 's', ' ', '.', '.', '/', 'd', 'r', '\t']);
      expect(output).toMatch(/^ls \.\.\/drive\/$/);
    });

    test('should show . files/directories', async ({ page }) => {
      const options = {
        initialDirectories: ['.adir'],
        initialFiles: { '.afile1': '', '.afile2': '' }
      };
      const output = await shellInputsSimpleN(
        page,
        [
          ['l', 's', ' ', '.', '\t'],
          ['l', 's', ' ', '.', 'a', '\t'],
          ['l', 's', ' ', '.', 'a', 'f', '\t']
        ],
        options
      );
      expect(output[0]).toMatch('ls .\r\n../      ./       .adir/   .afile1  .afile2\r\n');
      expect(output[1]).toMatch('ls .a\r\n.adir/   .afile1  .afile2\r\n');
      expect(output[2]).toEqual('ls .afile');
    });

    test('should show .. files/directories', async ({ page }) => {
      const options = {
        initialDirectories: ['..bdir1', '..bdir2'],
        initialFiles: { '..bfile': '', '.bf': '' }
      };
      const output = await shellInputsSimpleN(
        page,
        [
          ['l', 's', ' ', '.', '.', '\t'],
          ['l', 's', ' ', '.', '.', 'b', '\t'],
          ['l', 's', ' ', '.', '.', 'b', 'd', '\t'],
          ['l', 's', ' ', '.', '.', 'b', 'd', 'i', 'r', '1', '\t']
        ],
        options
      );
      expect(output[0]).toMatch('ls ..\r\n../       ..bdir1/  ..bdir2/  ..bfile\r\n');
      expect(output[1]).toMatch('ls ..b\r\n..bdir1/  ..bdir2/  ..bfile\r\n');
      expect(output[2]).toEqual('ls ..bdir');
      expect(output[3]).toEqual('ls ..bdir1/');
    });

    test('should show all files for command name followed by space', async ({ page }) => {
      expect(await shellInputsSimple(page, ['l', 's', ' ', '\t'])).toMatch(
        /^ls \r\ndirA\/ {2}file1 {2}file2\r\n/
      );
    });

    test('should complete at dot in filename', async ({ page }) => {
      const options = {
        initialFiles: { 'a.txt': '' }
      };
      expect(await shellInputsSimple(page, ['l', 's', ' ', 'a', '\t'], options)).toMatch(
        /^ls a.txt $/
      );
      expect(await shellInputsSimple(page, ['l', 's', ' ', 'a', '.', '\t'], options)).toMatch(
        /^ls a.txt $/
      );
      expect(await shellInputsSimple(page, ['l', 's', ' ', 'a', '.', 't', '\t'], options)).toMatch(
        /^ls a.txt $/
      );
    });

    test('should complete at two dots in filename', async ({ page }) => {
      const options = {
        initialFiles: { 'b..txt': '' }
      };
      expect(await shellInputsSimple(page, ['l', 's', ' ', 'b', '\t'], options)).toMatch(
        /^ls b..txt $/
      );
      expect(await shellInputsSimple(page, ['l', 's', ' ', 'b', '.', '\t'], options)).toMatch(
        /^ls b..txt $/
      );
      expect(await shellInputsSimple(page, ['l', 's', ' ', 'b', '.', '.', '\t'], options)).toMatch(
        /^ls b..txt $/
      );
      expect(
        await shellInputsSimple(page, ['l', 's', ' ', 'b', '.', '.', 't', '\t'], options)
      ).toMatch(/^ls b..txt $/);
    });
  });

  test.describe('tab complete builtin cd command', () => {
    const options = {
      initialDirectories: ['adir1', 'adir2'],
      initialFiles: { afile1: '', afile2: '' }
    };

    test('should match start of directory, ignoring filenames', async ({ page }) => {
      expect(
        await shellInputsSimple(page, ['c', 'd', ' ', 'a', 'd', 'i', 'r', '\t'], options)
      ).toMatch(/^cd adir\r\nadir1\/ {2}adir2\/\r\n/);
    });

    test('should add common startsWith', async ({ page }) => {
      expect(await shellInputsSimple(page, ['c', 'd', ' ', 'a', '\t'], options)).toMatch(
        /^cd adir$/
      );
    });

    test('should show all directories in cwd if no path mentioned', async ({ page }) => {
      expect(await shellInputsSimple(page, ['c', 'd', ' ', '\t'], options)).toMatch(
        /^cd \r\nadir1\/ {2}adir2\/ {2}dirA\/\r\n/
      );
    });
  });

  test.describe('tab complete ~ for home directory', () => {
    // Create a directory and files in the home directory before tab completing.
    const setup = [
      [...'mkdir ~/adir', '\r'],
      [...'touch ~/hfile1 ~/hfile2', '\r']
    ];

    test('should complete ~ to ~/', async ({ page }) => {
      expect(await shellInputsSimple(page, ['l', 's', ' ', '~', '\t'])).toEqual('ls ~/');
    });

    test('should show contents of home directory', async ({ page }) => {
      const output = await shellInputsSimpleN(page, [...setup, ['l', 's', ' ', '~', '/', '\t']]);
      expect(output[2]).toMatch(/^ls ~\/\r\nadir\/ {3}hfile1 {2}hfile2\r\n/);
      expect(output[2]).toMatch(/ls ~\/$/);
    });

    test('should add common startsWith in home directory', async ({ page }) => {
      const output = await shellInputsSimpleN(page, [
        ...setup,
        ['l', 's', ' ', '~', '/', 'h', 'f', '\t']
      ]);
      expect(output[2]).toEqual('ls ~/hfile');
    });

    test('should complete single directory in home directory', async ({ page }) => {
      const output = await shellInputsSimpleN(page, [
        ...setup,
        ['l', 's', ' ', '~', '/', 'a', '\t']
      ]);
      expect(output[2]).toEqual('ls ~/adir/');
    });

    test('should match only directories for cd', async ({ page }) => {
      const output = await shellInputsSimpleN(page, [...setup, ['c', 'd', ' ', '~', '/', '\t']]);
      expect(output[2]).toEqual('cd ~/adir/');
    });
  });

  test.describe('tab complete builtin cockle-config command', () => {
    test('should show all subcommands if none mentioned', async ({ page }) => {
      expect(await shellInputsSimple(page, ['c', 'o', '\t', '\t'])).toMatch(
        /^cockle-config \r\ncommand {2}module {3}package {2}stdin\r\n/
      );
    });

    test('should match a single subcommand', async ({ page }) => {
      expect(await shellInputsSimple(page, ['c', 'o', '\t', 's', '\t'])).toMatch(
        /^cockle-config stdin $/
      );
    });

    test('should append space to a complete matching subcommand', async ({ page }) => {
      expect(
        await shellInputsSimple(page, ['c', 'o', '\t', 's', 't', 'd', 'i', 'n', '\t'])
      ).toMatch(/^cockle-config stdin $/);
    });

    test('should leave unchanged if no matching subcommand', async ({ page }) => {
      expect(await shellInputsSimple(page, ['c', 'o', '\t', 'x', '\t'])).toMatch(
        /^cockle-config x$/
      );
    });

    test('should match stdin subcommand string possibles', async ({ page }) => {
      expect(await shellInputsSimple(page, ['c', 'o', '\t', 's', 't', '\t', '\t'])).toMatch(
        /^cockle-config stdin s$/
      );

      expect(await shellInputsSimple(page, ['c', 'o', '\t', 's', 't', '\t', 's', '\t'])).toMatch(
        /^cockle-config stdin s\r\nsab {2}sw\r\n/
      );

      expect(
        await shellInputsSimple(page, ['c', 'o', '\t', 's', 't', '\t', 's', 'w', '\t'])
      ).toMatch(/^cockle-config stdin sw $/);

      expect(
        await shellInputsSimple(page, ['c', 'o', '\t', 's', 't', '\t', 's', 'a', '\t'])
      ).toMatch(/^cockle-config stdin sab $/);
    });

    test('should match command subcommand string possibles', async ({ page }) => {
      expect(await shellInputsSimple(page, ['c', 'o', '\t', 'c', '\t', 'j', '\t'])).toMatch(
        /^cockle-config command j\r\njoin {6}jq {8}js-pager {2}js-tab {4}js-test\r\n/
      );

      expect(
        await shellInputsSimple(page, ['c', 'o', '\t', 'c', '\t', 'j', 's', '-', 't', 'e', '\t'])
      ).toMatch(/^cockle-config command js-test $/);
    });

    test('should match module subcommand string possibles', async ({ page }) => {
      expect(await shellInputsSimple(page, ['c', 'o', '\t', 'm', '\t', 'w', '\t'])).toMatch(
        /^cockle-config module wasm-test $/
      );
    });

    test('should match package subcommand string possibles', async ({ page }) => {
      expect(await shellInputsSimple(page, ['c', 'o', '\t', 'p', '\t', 'u', '\t'])).toMatch(
        /^cockle-config package util-$/
      );

      expect(
        await shellInputsSimple(page, ['c', 'o', '\t', 'p', '\t', 'u', '\t', 'w', '\t'])
      ).toMatch(/^cockle-config package util-wasm $/);
    });

    test('should show fallthrough -- arguments of subcommand', async ({ page }) => {
      expect(await shellInputsSimple(page, ['c', 'o', '\t', 'm', '\t', '-', '-', '\t'])).toMatch(
        /^cockle-config module --\r\n--help {4}--simple\r\n/
      );
    });

    test('should show -- arguments', async ({ page }) => {
      expect(await shellInputsSimple(page, ['c', 'o', '\t', '-', '-', '\t'])).toMatch(
        /^cockle-config --\r\n--help {5}--simple {3}--version {2}--worker\r\n/
      );
    });

    test('should match a -- arguments', async ({ page }) => {
      expect(await shellInputsSimple(page, ['c', 'o', '\t', '-', '-', 'v', '\t'])).toMatch(
        /^cockle-config --version $/
      );
    });

    test('should show - arguments', async ({ page }) => {
      expect(await shellInputsSimple(page, ['c', 'o', '\t', '-', '\t'])).toMatch(
        /^cockle-config -\r\n--help {5}--version {2}-h {9}-v\r\n--simple {3}--worker {3}-s {9}-w\r\n/
      );
    });

    test('should match a - arguments', async ({ page }) => {
      expect(await shellInputsSimple(page, ['c', 'o', '\t', '-', 'h', '\t'])).toMatch(
        /^cockle-config -h $/
      );
    });

    test('should take into account already parsed arguments', async ({ page }) => {
      // cockle-config command flags (-b, -e, -j, -w) are useful here.
      const output0 = await shellInputsSimple(page, 'co\tc\t\t'.split(''));
      expect(output0).toMatch('history');
      expect(output0).toMatch('js-tab');
      expect(output0).toMatch('sha256sum');

      // -b
      const output1 = await shellInputsSimple(page, 'co\tc\t-b \t'.split(''));
      expect(output1).toMatch('history');
      expect(output1).not.toMatch('js-tab');
      expect(output1).not.toMatch('sha256sum');

      // -j
      const output2 = await shellInputsSimple(page, 'co\tc\t-j js-t\t'.split(''));
      expect(output2).not.toMatch('history');
      expect(output2).toMatch('js-tab');
      expect(output2).not.toMatch('sha256sum');

      // -w
      const output3 = await shellInputsSimple(page, 'co\tc\t-w \t'.split(''));
      expect(output3).not.toMatch('history');
      expect(output3).not.toMatch('js-tab');
      expect(output3).toMatch('sha256sum');

      // -b -w
      const output4 = await shellInputsSimple(page, 'co\tc\t-b -w \t'.split(''));
      expect(output4).toMatch('history');
      expect(output4).not.toMatch('js-tab');
      expect(output4).toMatch('sha256sum');
    });

    ['-b -j', '-j -b', '-bj', '-jb'].forEach(args => {
      test(`should filter on combined boolean shortName arguments ${args}`, async ({ page }) => {
        const baseCmdLine = `cockle-config command ${args} `;

        const output0 = await shellInputsSimple(page, (baseCmdLine + 'j\t').split(''));
        expect(output0).toEqual(baseCmdLine + 'js-');

        const output1 = await shellInputsSimple(page, (baseCmdLine + 'js-t\t').split(''));
        expect(output1).toMatch(baseCmdLine + 'js-t\r\njs-tab   js-test\r\n');

        const output2 = await shellInputsSimple(page, (baseCmdLine + 'h\t').split(''));
        // Note does not match `head` which is a wasm command.
        expect(output2).toMatch(baseCmdLine + 'h\r\nhelp     history\r\n');

        const output3 = await shellInputsSimple(page, (baseCmdLine + 'hi\t').split(''));
        expect(output3).toEqual(baseCmdLine + 'history ');

        const output4 = await shellInputsSimple(page, (baseCmdLine + 'b\t').split(''));
        expect(output4).toEqual(baseCmdLine + 'b');
      });
    });
  });

  test.describe('tab complete last command of multiple commands', () => {
    test('should complete last command name', async ({ page }) => {
      expect(await shellInputsSimple(page, ['u', 'n', 'a', 'm', 'e', ';', 'a', 'l', '\t'])).toMatch(
        /^uname;alias $/
      );
    });

    test('should complete last builtin command', async ({ page }) => {
      expect(
        await shellInputsSimple(page, ['u', 'n', 'a', '\t', ';', 'c', 'o', '\t', 's', '\t'])
      ).toMatch(/^uname ;cockle-config stdin $/);
    });

    test('should complete last javascript command', async ({ page }) => {
      expect(
        await shellInputsSimple(page, [
          'u',
          'n',
          'a',
          '\t',
          ';',
          'j',
          's',
          '\t',
          't',
          'a',
          '\t',
          'c',
          '\t'
        ])
      ).toMatch(/^uname ;js-tab color $/);
    });

    // See external-command.test.ts for equivalent external command test.
  });
});
