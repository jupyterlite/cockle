import { expect } from '@playwright/test';
import { describeCoiAndNonCoi, shellLineSimpleN, test } from '../utils';

describeCoiAndNonCoi('command substitution', () => {
  test('should execute commands, nested substitutions and pipelines', async ({ page }) => {
    const output = await shellLineSimpleN(page, [
      'echo "$(echo hello)"',
      'echo pre$(echo middle)post',
      'echo "$(echo "$(echo nested)")"',
      'echo "$(echo hello | cat)"',
      'echo read | echo "$(cat)"'
    ]);
    expect(output[0]).toContain('\r\nhello\r\n');
    expect(output[1]).toContain('\r\npremiddlepost\r\n');
    expect(output[2]).toContain('\r\nnested\r\n');
    expect(output[3]).toContain('\r\nhello\r\n');
    expect(output[4]).toContain('\r\nread\r\n');
  });

  test('should remove trailing newlines and preserve quoted embedded newlines', async ({
    page
  }) => {
    const output = await shellLineSimpleN(page, [
      'echo "<$(echo -e \'first\\nsecond\\n\')>"',
      'echo "<$(echo -e \'one\\n\')>"',
      'echo "$(echo \'a)b\')"'
    ]);
    expect(output[0]).toContain('\r\n<first\r\nsecond>\r\n');
    expect(output[1]).toContain('\r\n<one>\r\n');
    expect(output[2]).toContain('\r\na)b\r\n');
  });

  test('should split only unquoted output and preserve quoted empty fields', async ({ page }) => {
    const output = await shellLineSimpleN(page, [
      'cat $(echo file1 file2)',
      'cat "$(echo file1 file2)"',
      'echo before $(true) after',
      'echo before "$(true)" after'
    ]);
    expect(output[0]).toContain('\r\nContents of the file');
    expect(output[0]).toContain('Second line\r\n');
    expect(output[1]).toContain('No such file or directory');
    expect(output[1]).not.toContain('Contents of the file');
    expect(output[2]).toContain('\r\nbefore after\r\n');
    expect(output[3]).toContain('\r\nbefore  after\r\n');
  });

  test('should expand unquoted wildcards but never re-expand output as shell syntax', async ({
    page
  }) => {
    const output = await shellLineSimpleN(page, [
      "echo $(echo 'file*')",
      'echo "$(echo \'file*\')"',
      'echo "$(echo \'$HOME; echo injected\')"',
      "echo $(echo '$HOME ; echo injected')"
    ]);
    expect(output[0]).toContain('\r\nfile1 file2\r\n');
    expect(output[1]).toContain('\r\nfile*\r\n');
    expect(output[2]).toContain('\r\n$HOME; echo injected\r\n');
    expect(output[3]).toContain('\r\n$HOME ; echo injected\r\n');
  });

  test('should leave single-quoted and escaped substitutions literal', async ({ page }) => {
    const output = await shellLineSimpleN(page, [
      "echo '$(echo hidden)'",
      'echo "\\$(echo hidden)"'
    ]);
    expect(output[0]).toContain('\r\n$(echo hidden)\r\n');
    expect(output[1]).toContain('\r\n$(echo hidden)\r\n');
  });

  test('should use substitution output as a command name and its arguments', async ({ page }) => {
    const output = await shellLineSimpleN(page, [
      '$(echo echo) hello',
      "$(echo 'echo hello')",
      '"$(echo echo)" quoted',
      '$(true) echo survived'
    ]);
    expect(output[0]).toContain('\r\nhello\r\n');
    expect(output[1]).toContain('\r\nhello\r\n');
    expect(output[2]).toContain('\r\nquoted\r\n');
    expect(output[3]).toContain('\r\nsurvived\r\n');
  });

  test('should expand scalar assignments left to right without leaking command prefixes', async ({
    page
  }) => {
    const output = await shellLineSimpleN(page, [
      "A=$(echo -e 'a b\\n')",
      'echo "<$A>"',
      'A=first B=$(echo "$A"); echo "$A:$B"',
      'A=outer',
      'A=inner echo "$(echo "$A")"',
      'echo "$A"',
      'A=inner B=$(echo "$A") env | grep "^B="',
      'export VALUE="$(echo \'a b\')"; echo "$VALUE"'
    ]);
    expect(output[1]).toContain('\r\n<a b>\r\n');
    expect(output[2]).toContain('\r\nfirst:first\r\n');
    expect(output[4]).toContain('\r\nouter\r\n');
    expect(output[5]).toContain('\r\nouter\r\n');
    expect(output[6]).toContain('\r\nB=inner\r\n');
    expect(output[7]).toContain('\r\na b\r\n');
  });

  test('should support redirects, here strings and filesystem effects', async ({ page }) => {
    const output = await shellLineSimpleN(page, [
      'echo saved > "$(echo out)"',
      'cat "$(echo out)"',
      'cat <<< "$(echo \'a b\')"',
      'echo "$(echo inner > from-substitution; cat from-substitution)"',
      'cat from-substitution'
    ]);
    expect(output[1]).toContain('\r\nsaved\r\n');
    expect(output[2]).toContain('\r\na b\r\n');
    expect(output[3]).toContain('\r\ninner\r\n');
    expect(output[4]).toContain('\r\ninner\r\n');
  });

  test('should inherit earlier redirects while expanding later targets', async ({ page }) => {
    const output = await shellLineSimpleN(page, [
      'echo diagnostic > input',
      'echo fallback | echo saved < input >"$(cat)"',
      'cat diagnostic',
      'echo value 2>errors >"$(echo first >&2; echo second >&2; echo result)"',
      'cat errors',
      'cat result'
    ]);
    expect(output[2]).toContain('\r\nsaved\r\n');
    expect(output[3]).not.toContain('\r\nfirst\r\n');
    expect(output[4]).toContain('\r\nfirst\r\nsecond\r\n');
    expect(output[5]).toContain('\r\nvalue\r\n');
  });

  test('should expand unquoted heredoc bodies but keep quoted delimiters literal', async ({
    page
  }) => {
    const output = await shellLineSimpleN(page, [
      'cat <<EOF',
      '"$(echo expanded)"',
      'EOF',
      "cat <<'EOF'",
      '$(echo literal)',
      'EOF',
      'cat <<EOF',
      '\\$(echo escaped)',
      'EOF'
    ]);
    expect(output[2]).toContain('\r\n"expanded"\r\n');
    expect(output[5]).toContain('\r\n$(echo literal)\r\n');
    expect(output[8]).toContain('\r\n$(echo escaped)\r\n');
  });

  test('should parse heredocs containing closing parentheses inside substitutions', async ({
    page
  }) => {
    const output = await shellLineSimpleN(page, ['echo "$(cat <<EOF', 'inner)', 'EOF', ')"']);
    expect(output[3]).toContain('\r\ninner)\r\n');
  });

  test('should preserve quoted heredoc delimiters while scanning substitutions', async ({
    page
  }) => {
    const output = await shellLineSimpleN(page, [
      'echo "$(cat <<E"OF"',
      'partial)',
      'EOF',
      ')"',
      "echo \"$(cat <<')'",
      'quoted)',
      ')',
      ')"'
    ]);
    expect(output[3]).toContain('\r\npartial)\r\n');
    expect(output[7]).toContain('\r\nquoted)\r\n');
  });

  test('should leave stderr visible unless it is explicitly captured', async ({ page }) => {
    const output = await shellLineSimpleN(page, [
      'VALUE=$(echo output; echo problem >&2)',
      'echo "<$VALUE>"',
      'VALUE=$(echo captured >&2 2>&1)',
      'echo "<$VALUE>"',
      'VALUE=$(echo captured 2>&1 >&2)',
      'echo "<$VALUE>"',
      'VALUE=$(missing_substitution_command 2>&1)',
      'echo "$VALUE"'
    ]);
    expect(output[0]).toContain('\r\nproblem\r\n');
    expect(output[0]).not.toContain('\r\noutput\r\n');
    expect(output[1]).toContain('\r\n<output>\r\n');
    expect(output[2]).toContain('\r\ncaptured\r\n');
    expect(output[3]).toContain('\r\n<>\r\n');
    expect(output[5]).toContain('\r\n<captured>\r\n');
    expect(output[6]).not.toContain('\r\nError:');
    expect(output[7]).toContain("Error: 'missing_substitution_command': command not found\r\n");
  });

  test('should isolate variables, aliases and working directory', async ({ page }) => {
    const output = await shellLineSimpleN(page, [
      'export A=outer',
      'alias marker="echo parent"',
      'echo "$(export A=inner; alias marker=\'echo child\'; cd dirA; echo $A; pwd)"',
      'echo $A',
      'marker',
      'pwd'
    ]);
    expect(output[2]).toContain('\r\ninner\r\n/drive/dirA\r\n');
    expect(output[3]).toContain('\r\nouter\r\n');
    expect(output[4]).toContain('\r\nparent\r\n');
    expect(output[5]).toContain('\r\n/drive\r\n');
  });

  test('should inherit aliases and execute multiple substitutions in order', async ({ page }) => {
    const output = await shellLineSimpleN(
      page,
      ['echo "$(say)"', 'echo "$(echo first > ordered)$(cat ordered)"'],
      { aliases: { say: 'echo hello' } }
    );
    expect(output[0]).toContain('\r\nhello\r\n');
    expect(output[1]).toContain('\r\nfirst\r\n');
  });

  test('should expand exit status in lexical order around substitutions', async ({ page }) => {
    const output = await shellLineSimpleN(page, [
      'true; echo "$?$(false)$?"',
      'false; echo "$?$(true)$?"',
      'true; echo "$?" "$(false)" "$?"',
      'A=$(false) B=$?; echo "$B:$?"',
      'true; echo "$(false)$(echo $?)"'
    ]);
    expect(output[0]).toContain('\r\n01\r\n');
    expect(output[1]).toContain('\r\n10\r\n');
    expect(output[2]).toContain('\r\n0  1\r\n');
    expect(output[3]).toContain('\r\n1:1\r\n');
    expect(output[4]).toContain('\r\n1\r\n');
  });

  test('should return the last substitution status only when no command is run', async ({
    page
  }) => {
    const result = await page.evaluate(async () => {
      const { shell, output } = await globalThis.cockle.shellSetupSimple();
      const codes: number[] = [];
      for (const line of [
        'VALUE=$(false)',
        'echo "$(false)"',
        '$(false)',
        'A=$(false) B=$(true)',
        'A=$(true) B=$(false)',
        'VALUE=$(missing_substitution_command)',
        'false; echo "$(echo $?)"',
        'A=$(false) >$(echo status-file; true)',
        'A=$(true) >$(echo status-file; false)',
        '>$(echo status-file; false)'
      ]) {
        await shell.inputLine(line);
        codes.push(await shell.exitCode());
      }
      return { codes, text: output.text };
    });
    expect(result.codes).toEqual([1, 0, 1, 0, 1, 127, 0, 0, 1, 1]);
    expect(result.text).toContain("'missing_substitution_command': command not found");
    expect(result.text).toContain('\r\n1\r\n');
  });

  test('should not terminate or clear the invoking shell history', async ({ page }) => {
    const output = await shellLineSimpleN(page, [
      'echo "$(history -c)"',
      'history',
      'echo "$(exit; echo unreachable)"',
      'echo alive'
    ]);
    expect(output[1]).toMatch(/\d+ {2}echo "\$\(history -c\)"/);
    expect(output[2]).not.toContain('\r\nunreachable\r\n');
    expect(output[3]).toContain('\r\nalive\r\n');
  });

  test('should continue incomplete substitutions across input lines', async ({ page }) => {
    const output = await shellLineSimpleN(page, ['echo "$(echo hello |', 'cat', ')"']);
    expect(output[0]).toContain('> ');
    expect(output[1]).toContain('> ');
    expect(output[2]).toContain('\r\nhello\r\n');
  });

  test('should capture external command output without leaking its environment changes', async ({
    page
  }) => {
    const text = await page.evaluate(async () => {
      const { externalCommands, shellSetupSimple } = globalThis.cockle;
      const { shell, output } = await shellSetupSimple({ externalCommands });
      await shell.inputLine('echo "$(external-cmd stdout)"');
      await shell.inputLine('VALUE=$(external-cmd environment)');
      await shell.inputLine('echo "TEST_VAR=<$TEST_VAR>"');
      return output.text;
    });
    expect(text).toContain('\r\nOutput line 1\r\nOutput line 2\r\n');
    expect(text).toContain('\r\nTEST_VAR=<>\r\n');
  });
});
