import type { SubstitutionResult } from '../../src/expand';
import {
  expandAssignment,
  expandFields,
  expandHeredoc,
  expandPrompt,
  expandString,
  expandToken,
  resolveHeredocSubstitutions,
  resolveSubstitutions,
  splitToken,
  splitTokenFields
} from '../../src/expand';
import type { Token } from '../../src/tokenize';
import { tokenize } from '../../src/tokenize';

/**
 * Expand environment variable references in command arguments, returning the field texts.
 */
function expandTokens(tokens: Token[], environment: ReadonlyMap<string, string>): string[] {
  return expandFields(tokens, environment).map(field => field.text);
}

function getEnvironment(): Map<string, string> {
  const environment = new Map<string, string>();
  environment.set('HOME', '/home/cockle');
  environment.set('NAME', 'world');
  environment.set('A', 'x');
  environment.set('B', 'y');
  environment.set('EMPTY', '');
  return environment;
}

/** A runner which always returns the given output and status. */
const output =
  (text: string, exitCode: number = 0) =>
  async (): Promise<SubstitutionResult> => ({
    output: text,
    exitCode,
    previousExitCode: '0'
  });

/** Resolve the first token of source, running its substitution with the given output. */
async function substitute(source: string, text: string): Promise<Token> {
  return resolveSubstitutions(tokenize(source)[0], output(text));
}

describe('expandString', () => {
  const environment = getEnvironment();

  test('should expand $NAME', () => {
    expect(expandString('$HOME', environment)).toEqual('/home/cockle');
  });

  test('should expand ${NAME} including adjacent characters', () => {
    expect(expandString('${NAME}there', environment)).toEqual('worldthere');
    expect(expandString('hello ${NAME}', environment)).toEqual('hello world');
  });

  test('should join multiple references', () => {
    expect(expandString('$HOME/$NAME', environment)).toEqual('/home/cockle/world');
  });

  test('should expand a reference to an unset variable to an empty string', () => {
    expect(expandString('$UNKNOWN', environment)).toEqual('');
  });

  test('should treat a set-but-empty variable the same as an unset one', () => {
    expect(expandString('$EMPTY-x', environment)).toEqual('-x');
  });

  test('should expand $? to the exit code of the previous command', () => {
    const env2 = new Map(environment);
    env2.set('?', '2');
    expect(expandString('$?', env2)).toEqual('2');
    expect(expandString('$?x', env2)).toEqual('2x');
    expect(expandString('${?}', env2)).toEqual('2');
    // Nothing has run yet, and bash reports 0 there.
    expect(expandString('$?', environment)).toEqual('0');
  });

  test('should leave a dollar that starts no reference', () => {
    expect(expandString('$', environment)).toEqual('$');
    expect(expandString('a$', environment)).toEqual('a$');
    expect(expandString('$9', environment)).toEqual('$9');
    expect(expandString('${', environment)).toEqual('${');
  });

  test('should remove a backslash and not expand the following reference', () => {
    // bash: 'X=w; echo \$X' prints '$X'.
    expect(expandString('\\$HOME', environment)).toEqual('$HOME');
    expect(expandString('a\\$HOME', environment)).toEqual('a$HOME');
  });

  test('should remove a backslash before a character that is not special', () => {
    expect(expandString('\\\\', environment)).toEqual('\\');
    expect(expandString('a\\qb', environment)).toEqual('aqb');
  });

  test('should not recursively expand', () => {
    const env2 = new Map(environment);
    env2.set('A', '$B');
    expect(expandString('$A', env2)).toEqual('$B');
  });
});

describe('expandPrompt', () => {
  function prompt(value: string, pwd: string): string {
    const environment = getEnvironment();
    environment.set('PWD', pwd);
    return expandPrompt(value, environment);
  }

  test('should expand \\w to the current directory', () => {
    expect(prompt('\\w$ ', '/drive/dirA')).toEqual('/drive/dirA$ ');
  });

  test('should expand \\W to the last component of the current directory', () => {
    expect(prompt('\\W$ ', '/drive/dirA')).toEqual('dirA$ ');
  });

  test('should replace a leading $HOME with ~', () => {
    expect(prompt('\\w$ ', '/home/cockle')).toEqual('~$ ');
    expect(prompt('\\W$ ', '/home/cockle')).toEqual('~$ ');
    expect(prompt('\\w$ ', '/home/cockle/dirA')).toEqual('~/dirA$ ');
    expect(prompt('\\W$ ', '/home/cockle/dirA')).toEqual('dirA$ ');
    expect(prompt('\\w$ ', '/home/cockle2')).toEqual('/home/cockle2$ ');
  });

  test('should expand the root directory to /', () => {
    expect(prompt('\\w$ ', '/')).toEqual('/$ ');
    expect(prompt('\\W$ ', '/')).toEqual('/$ ');
  });

  test('should not expand an escaped backslash followed by w or W', () => {
    expect(prompt('\\\\w$ ', '/drive')).toEqual('\\w$ ');
    expect(prompt('\\\\W$ ', '/drive')).toEqual('\\W$ ');
  });

  test('should not expand a $ or backslash in the directory name', () => {
    expect(prompt('\\w$ ', '/drive/$NAME')).toEqual('/drive/$NAME$ ');
    expect(prompt('\\W$ ', '/drive/a\\b')).toEqual('a\\b$ ');
  });

  test('should expand environment variable references', () => {
    expect(prompt('$NAME:\\W$ ', '/drive')).toEqual('world:drive$ ');
  });
});

describe('expandHeredoc', () => {
  const environment = getEnvironment();

  test('should preserve backslashes before characters that are not special', () => {
    expect(expandHeredoc('\\q', environment)).toEqual('\\q');
  });

  test('should remove backslashes only before special characters', () => {
    expect(expandHeredoc('\\$HOME \\\\ \\`', environment)).toEqual('$HOME \\ `');
  });
});

describe('expandToken / expandTokens', () => {
  const environment = getEnvironment();

  test('should expand unquoted tokens', () => {
    expect(expandTokens(tokenize('echo $HOME'), environment)).toEqual(['echo', '/home/cockle']);
  });

  test('should expand double-quoted tokens', () => {
    expect(expandTokens(tokenize('echo "$HOME"'), environment)).toEqual(['echo', '/home/cockle']);
  });

  test('should not expand single-quoted tokens', () => {
    expect(expandTokens(tokenize("echo '$HOME'"), environment)).toEqual(['echo', '$HOME']);
  });

  test('should not expand a single-quoted section inside a token', () => {
    expect(expandTokens(tokenize("echo pre'$X'"), environment)).toEqual(['echo', 'pre$X']);
    expect(expandTokens(tokenize("echo 'don'$HOME"), environment)).toEqual([
      'echo',
      'don/home/cockle'
    ]);
  });

  test('should handle a single-quoted section followed by an unquoted reference', () => {
    const env2 = new Map(environment);
    env2.set('Y', 'y');
    expect(expandTokens(tokenize("echo '$X'$Y"), env2)).toEqual(['echo', '$Xy']);
  });

  test('should not expand a name across a quoted-section boundary', () => {
    // Real bash: `X=x; echo $X'a'` prints `xa`, `X=x; echo "$X"a` prints `xa`: the name ends at
    // the boundary, so the lookup is for X and never for 'Xa'.
    const env2 = new Map(environment);
    env2.set('X', 'x');
    expect(expandTokens(tokenize("echo $X'a'"), env2)).toEqual(['echo', 'xa']);
    expect(expandTokens(tokenize('echo "$X"a'), env2)).toEqual(['echo', 'xa']);
    env2.set('Xa', 'wrong');
    expect(expandTokens(tokenize('echo $X""a'), env2)).toEqual(['echo', 'xa']);
    expect(expandTokens(tokenize("echo $X''a"), env2)).toEqual(['echo', 'xa']);
    expect(expandTokens(tokenize('echo "$X"""a'), env2)).toEqual(['echo', 'xa']);
  });

  test('should expand the value part of a NAME=value argument', () => {
    expect(expandTokens(tokenize('export A=$HOME'), environment)).toEqual([
      'export',
      'A=/home/cockle'
    ]);
  });

  test('should expand an argument of a wasm command', () => {
    expect(expandTokens(tokenize('env A=$HOME'), environment)).toEqual(['env', 'A=/home/cockle']);
  });

  test('should not change tokens without a dollar', () => {
    expect(expandTokens(tokenize('ls -al file1'), environment)).toEqual(['ls', '-al', 'file1']);
    expect(expandToken(tokenize('echo plain')[1], environment)).toEqual('plain');
  });

  test('should expand a token that the shell itself does not expand', () => {
    // Redirect targets are out of scope for the shell wiring, but the helper works on the token.
    const env2 = new Map(environment);
    env2.set('OUT', 'out.txt');
    const tokens = tokenize('echo hello > $OUT');
    expect(expandToken(tokens[3], env2)).toEqual('out.txt');
  });

  test('should expand the value of a NAME=value token', () => {
    // Both sides of 'NAME=value' are expanded: real bash `A=1 B=$A` sets B to 1, so the shell
    // relies on the value being expanded against the environment it has updated so far.
    const env2 = new Map(environment);
    env2.set('Y', 'z');
    expect(expandToken(tokenize('B=$Y')[0], env2)).toEqual('B=z');
    expect(expandToken(tokenize('B=$A')[0], environment)).toEqual('B=x');
  });

  test('should not expand an escaped dollar', () => {
    expect(expandTokens(tokenize('echo $\\HOME'), environment)).toEqual(['echo', '$HOME']);
    // The name ends at an escaped character: 'HO=x; echo $HO\ME' prints 'xME'.
    const env2 = new Map(environment);
    env2.set('HO', 'x');
    expect(expandTokens(tokenize('echo $H\\OME'), env2)).toEqual(['echo', 'OME']);
    expect(expandTokens(tokenize('echo $HO\\ME'), env2)).toEqual(['echo', 'xME']);
  });

  test('should treat a quoted dollar as literal', () => {
    // bash: 'echo "$"x' prints '$x'.
    expect(expandTokens(tokenize('echo "$"x'), environment)).toEqual(['echo', '$x']);
    expect(expandTokens(tokenize('echo "a"b"c"'), environment)).toEqual(['echo', 'abc']);
  });
});

describe('splitToken', () => {
  const environment = getEnvironment();
  environment.set('SP', 'a b');
  environment.set('SPACES', '  ');

  const split = (source: string): string[] => splitToken(tokenize(source)[0], environment);

  test('should split an unquoted expansion on whitespace', () => {
    expect(split('$SP')).toEqual(['a', 'b']);
    expect(split('a$SP')).toEqual(['aa', 'b']);
    expect(split('$SP$SP')).toEqual(['a', 'ba', 'b']);
    expect(split('x $SP')).toEqual(['x']);
  });

  test('should not split a quoted or literal space', () => {
    expect(split('"$SP"')).toEqual(['a b']);
    expect(split('pre"$SP"')).toEqual(['prea b']);
    expect(split('"a b"')).toEqual(['a b']);
    expect(split('a b')).toEqual(['a']);
  });

  test('should not split when the whitespace run includes a literal character', () => {
    // bash: 'A=" "; set -- x$A" "y' gives the two fields 'x' and ' y'.
    const env2 = new Map(environment);
    env2.set('A', ' ');
    const tokens = tokenize('x$A" "y');
    expect(splitToken(tokens[0], env2)).toEqual(['x', ' y']);
  });

  test('should discard a field produced only by an expansion', () => {
    const env2 = new Map(environment);
    env2.set('EMPTY', '');
    env2.set('SPACES', '  ');
    expect(splitToken(tokenize('$EMPTY')[0], env2)).toEqual([]);
    expect(splitToken(tokenize('"$EMPTY"')[0], env2)).toEqual(['']);
    expect(splitToken(tokenize('$SPACES')[0], env2)).toEqual([]);
    expect(splitToken(tokenize('x$SPACES')[0], env2)).toEqual(['x']);
  });

  test('should keep a multi-character value in one field', () => {
    expect(split('$HOME')).toEqual(['/home/cockle']);
    expect(split('plain')).toEqual(['plain']);
  });

  test('should keep an escaped space in one field', () => {
    expect(splitToken(tokenize('echo a\\ b')[1], environment)).toEqual(['a b']);
    expect(expandToken(tokenize('A=b\\ c')[0], environment)).toEqual('A=b c');
  });

  test('should keep a backslash that escaped another backslash literal', () => {
    // The tokenizer removes the escaping backslash of the pair, so the remaining one is literal
    // and must not escape the character after it: bash prints 'a\b' and 'a\x'.
    const env = new Map(environment);
    env.set('A', 'x');
    expect(expandToken(tokenize('echo a\\\\b')[1], environment)).toEqual('a\\b');
    expect(expandTokens(tokenize('echo "a\\\\$A"'), env)).toEqual(['echo', 'a\\x']);
  });
});

describe('splitTokenFields', () => {
  const environment = getEnvironment();
  environment.set('STAR', '*');

  const fields = (source: string, env: Map<string, string> = environment) =>
    splitTokenFields(tokenize(source)[0], env);

  test('should mark quoted and escaped characters', () => {
    expect(fields("'f*'")).toEqual([{ text: 'f*', quoted: [true, true] }]);
    expect(fields('f\\*')).toEqual([{ text: 'f*', quoted: [false, true] }]);
    expect(fields('plain')).toEqual([
      { text: 'plain', quoted: [false, false, false, false, false] }
    ]);
  });

  test('should mark only the quoted part of a word', () => {
    expect(fields('f"*"x')).toEqual([{ text: 'f*x', quoted: [false, true, false] }]);
  });

  test('should keep an expansion unquoted and a quoted expansion literal', () => {
    expect(fields('$STAR')).toEqual([{ text: '*', quoted: [false] }]);
    expect(fields('"$STAR"')).toEqual([{ text: '*', quoted: [true] }]);
  });

  test('should keep the quoting of each field separate', () => {
    const env = new Map(environment);
    env.set('SP', 'a b');
    expect(fields('x$SP', env)).toEqual([
      { text: 'xa', quoted: [false, false] },
      { text: 'b', quoted: [false] }
    ]);
    expect(fields('x"$SP"', env)).toEqual([{ text: 'xa b', quoted: [false, true, true, true] }]);
  });

  test('should have the same text as splitToken', () => {
    const env = new Map(environment);
    env.set('SP', 'a b');
    for (const source of ['$SP', 'x"$SP"', "'a b'", 'plain', '$EMPTY', 'a\\ b']) {
      expect(splitTokenFields(tokenize(source)[0], env).map(field => field.text)).toEqual(
        splitToken(tokenize(source)[0], env)
      );
    }
  });
});

describe('tilde expansion', () => {
  const environment = getEnvironment();

  const fields = (source: string, env: Map<string, string> = environment) =>
    splitTokenFields(tokenize(source)[0], env);
  const text = (source: string, env: Map<string, string> = environment) =>
    fields(source, env).map(field => field.text);

  test('should expand ~ on its own and before a slash', () => {
    expect(text('~')).toEqual(['/home/cockle']);
    expect(text('~/')).toEqual(['/home/cockle/']);
    expect(text('~/x/y')).toEqual(['/home/cockle/x/y']);
    expect(expandToken(tokenize('~/x')[0], environment)).toEqual('/home/cockle/x');
  });

  test('should not expand a quoted or escaped ~', () => {
    expect(text("'~'")).toEqual(['~']);
    expect(text('"~/x"')).toEqual(['~/x']);
    expect(text('\\~')).toEqual(['~']);
    expect(text('\\~/x')).toEqual(['~/x']);
  });

  test('should not expand ~ followed by a quoted slash', () => {
    expect(text('~"/x"')).toEqual(['~/x']);
  });

  test('should not expand ~ that is not at the start of the word', () => {
    expect(text('a~')).toEqual(['a~']);
    expect(text('a/~')).toEqual(['a/~']);
    expect(text('a/~/b')).toEqual(['a/~/b']);
  });

  test('should not expand ~ followed by other characters', () => {
    expect(text('~name')).toEqual(['~name']);
    expect(text('~name/x')).toEqual(['~name/x']);
    expect(text('~+')).toEqual(['~+']);
    expect(text('~-')).toEqual(['~-']);
    expect(text('~:x')).toEqual(['~:x']);
  });

  test('should mark the expanded text as quoted so that it is not a wildcard', () => {
    const env = new Map(environment);
    env.set('HOME', '/h*');
    expect(fields('~/*', env)).toEqual([
      { text: '/h*/*', quoted: [true, true, true, false, false] }
    ]);
  });

  test('should not split the expanded text into fields', () => {
    const env = new Map(environment);
    env.set('HOME', '/my home');
    expect(text('~/x', env)).toEqual(['/my home/x']);
  });

  test('should expand references after the ~', () => {
    expect(text('~/$NAME')).toEqual(['/home/cockle/world']);
  });

  test('should leave ~ if HOME is not set', () => {
    const env = new Map(environment);
    env.delete('HOME');
    expect(text('~', env)).toEqual(['~']);
    expect(text('~/x', env)).toEqual(['~/x']);
  });

  test('should not expand ~ in a string, prompt or here document', () => {
    expect(expandString('~/x', environment)).toEqual('~/x');
    expect(expandPrompt('~/x', environment)).toEqual('~/x');
    expect(expandHeredoc('~/x', environment)).toEqual('~/x');
  });

  test('should not expand ~ in the value of a NAME=value argument', () => {
    expect(text('A=~/x')).toEqual(['A=~/x']);
  });

  test('should expand ~ at the start of an assignment value and after each colon', () => {
    const assign = (source: string) => expandAssignment(tokenize(source)[0], environment);
    expect(assign('A=~')).toEqual('A=/home/cockle');
    expect(assign('A=~/x')).toEqual('A=/home/cockle/x');
    expect(assign('A=~/x:~/y')).toEqual('A=/home/cockle/x:/home/cockle/y');
    expect(assign('A=~:~')).toEqual('A=/home/cockle:/home/cockle');
    expect(assign('A=$B:~/y')).toEqual('A=y:/home/cockle/y');
  });

  test('should not expand other ~ in an assignment value', () => {
    const assign = (source: string) => expandAssignment(tokenize(source)[0], environment);
    expect(assign('A=x~')).toEqual('A=x~');
    expect(assign('A=x/~')).toEqual('A=x/~');
    expect(assign('A="~"')).toEqual('A=~');
    expect(assign("A='~/x'")).toEqual('A=~/x');
    expect(assign('A=~name')).toEqual('A=~name');
  });
});

describe('resolveSubstitutions', () => {
  /** Runs commands from a fixed table, recording each command it was asked to run. */
  function runner(table: Record<string, string>, commands: string[]) {
    return async (command: string): Promise<SubstitutionResult> => {
      commands.push(command);
      return { output: table[command] ?? '', exitCode: 0, previousExitCode: '0' };
    };
  }

  test('should record the raw span of a substitution in a token', () => {
    expect(tokenize('echo pre$(cmd)post')[1].substitutions).toEqual([
      { start: 3, end: 9, command: 'cmd' }
    ]);
  });

  test('should return the original token when it has no substitutions', async () => {
    const token = tokenize('echo plain')[1];
    expect(await resolveSubstitutions(token, output('unused'))).toBe(token);
  });

  test('should resolve each substitution in order and keep its span and command', async () => {
    const commands: string[] = [];
    const original = tokenize('a$(one)b$(two)c')[0];
    const resolved = await resolveSubstitutions(
      original,
      runner({ one: '1', two: '22' }, commands)
    );
    expect(commands).toEqual(['one', 'two']);
    expect(resolved.value).toEqual('a$(one)b$(two)c');
    expect(resolved.substitutions).toEqual([
      { start: 1, end: 7, command: 'one', output: '1', exitCode: 0, previousExitCode: '0' },
      { start: 8, end: 14, command: 'two', output: '22', exitCode: 0, previousExitCode: '0' }
    ]);
    // The original token is reusable: its entries are not given an output.
    expect(original.substitutions).toEqual([
      { start: 1, end: 7, command: 'one' },
      { start: 8, end: 14, command: 'two' }
    ]);
    expect(resolved.quoted).toBe(original.quoted);
  });

  test('should give nested substitutions to the runner as raw command text', async () => {
    const commands: string[] = [];
    await resolveSubstitutions(
      tokenize('echo $(echo "$(date)" | tr a b)')[1],
      runner({}, commands)
    );
    expect(commands).toEqual(['echo "$(date)" | tr a b']);
  });

  test('should not record a single-quoted substitution', () => {
    expect(tokenize("echo '$(cmd)'")[1].substitutions).toBeUndefined();
  });

  test('should strip trailing newlines from the output', async () => {
    const token = await substitute('$(cmd)', 'out\n\n');
    expect(token.substitutions).toEqual([
      { start: 0, end: 6, command: 'cmd', output: 'out', exitCode: 0, previousExitCode: '0' }
    ]);
    const inner = await substitute('$(cmd)', 'a\nb\n');
    expect(inner.substitutions?.[0].output).toEqual('a\nb');
  });

  test('should expand the resolved output once and never rescan it', async () => {
    const environment = getEnvironment();
    const token = await substitute('$($HOME)', '$HOME `x` \\ *');
    expect(expandToken(token, environment)).toEqual('$HOME `x` \\ *');
    expect(splitToken(token, environment)).toEqual(['$HOME', '`x`', '\\', '*']);
  });

  test('should split an unquoted substitution but not a quoted one', async () => {
    const environment = getEnvironment();
    expect(splitToken(await substitute('x$(cmd)', 'a b'), environment)).toEqual(['xa', 'b']);
    expect(splitToken(await substitute('x"$(cmd)"', 'a b'), environment)).toEqual(['xa b']);
  });

  test('should keep word splitting and globbing metadata of the output', async () => {
    const environment = getEnvironment();
    expect(splitTokenFields(await substitute('x$(cmd)', 'a b'), environment)).toEqual([
      { text: 'xa', quoted: [false, false] },
      { text: 'b', quoted: [false] }
    ]);
    expect(splitTokenFields(await substitute('x"$(cmd)"', 'a b'), environment)).toEqual([
      { text: 'xa b', quoted: [false, true, true, true] }
    ]);
    expect(splitTokenFields(await substitute('$(cmd)', '*'), environment)).toEqual([
      { text: '*', quoted: [false] }
    ]);
    expect(splitTokenFields(await substitute('"$(cmd)"', '*'), environment)).toEqual([
      { text: '*', quoted: [true] }
    ]);
  });

  test('should keep captured shell syntax and glob characters literal', async () => {
    const environment = getEnvironment();
    const text = '$HOME; echo hi';
    const token = await substitute('"$(cmd)"', text);
    expect(expandToken(token, environment)).toEqual(text);
    expect(splitTokenFields(token, environment)).toEqual([
      { text, quoted: new Array<boolean>(text.length).fill(true) }
    ]);
    expect(splitTokenFields(await substitute('$(cmd)', 'a*'), environment)).toEqual([
      { text: 'a*', quoted: [false, false] }
    ]);
  });

  test('should keep an embedded newline and strip only trailing ones', async () => {
    const environment = getEnvironment();
    const token = await substitute('"$(cmd)"', 'first\nsecond\n\n');
    expect(token.substitutions?.[0].output).toEqual('first\nsecond');
    expect(expandToken(token, environment)).toEqual('first\nsecond');
    expect(splitToken(await substitute('$(cmd)', 'a\nb\n'), environment)).toEqual(['a', 'b']);
  });

  test('should give no field for an empty unquoted substitution', async () => {
    const environment = getEnvironment();
    expect(splitToken(await substitute('$(cmd)', ''), environment)).toEqual([]);
    expect(splitToken(await substitute('"$(cmd)"', ''), environment)).toEqual(['']);
  });

  test('should reject a token whose substitutions have no output', () => {
    const token = tokenize('$(cmd)')[0];
    expect(() => expandToken(token, getEnvironment())).toThrow(/Unresolved/);
    expect(() => splitTokenFields(token, getEnvironment())).toThrow(/Unresolved/);
  });

  test('should replay $? in lexical order around substitutions', async () => {
    const environment = getEnvironment();
    environment.set('?', '5');
    const falseResult = async (): Promise<SubstitutionResult> => ({
      output: '',
      exitCode: 1,
      previousExitCode: '0'
    });
    // bash: 'true; echo "$(false)$?"' prints 1, and 'true; echo "$?$(false)$?"' prints 01.
    const after = await resolveSubstitutions(tokenize('"$(false)$?"')[0], falseResult);
    expect(expandToken(after, environment)).toEqual('1');
    const around = await resolveSubstitutions(tokenize('"$?$(false)$?"')[0], falseResult);
    expect(expandToken(around, environment)).toEqual('01');
    expect(expandString('$?', environment)).toEqual('5');
    expect(expandString('${?}', environment)).toEqual('5');
  });

  test('should carry $? across two substitutions', async () => {
    const environment = getEnvironment();
    environment.set('?', '7');
    const statuses: [number, string][] = [
      [3, '7'],
      [4, '3']
    ];
    const token = await resolveSubstitutions(tokenize('$?$(a)$?$(b)$?')[0], async () => {
      const [exitCode, previousExitCode] = statuses.shift()!;
      return { output: '', exitCode, previousExitCode };
    });
    expect(token.substitutions?.map(s => [s.exitCode, s.previousExitCode])).toEqual([
      [3, '7'],
      [4, '3']
    ]);
    expect(expandToken(token, environment)).toEqual('734');
  });
});

describe('resolveHeredocSubstitutions', () => {
  const commands: string[] = [];
  const run = async (command: string): Promise<SubstitutionResult> => {
    commands.push(command);
    return { output: `[${command}]`, exitCode: 0, previousExitCode: '0' };
  };

  /** Resolve substitutions in a body then expand it with an environment with NAME=world. */
  async function expandBody(body: string, text: string): Promise<string> {
    return expandHeredoc(
      body,
      getEnvironment(),
      await resolveHeredocSubstitutions(body, output(text))
    );
  }

  beforeEach(() => {
    commands.length = 0;
  });

  test('should find substitutions in a heredoc body which has no quotes of its own', async () => {
    const body = 'a $(one) "$(two)" \'$(three)\'';
    const substitutions = await resolveHeredocSubstitutions(body, run);
    expect(commands).toEqual(['one', 'two', 'three']);
    expect(substitutions).toEqual([
      { start: 2, end: 8, command: 'one', output: '[one]', exitCode: 0, previousExitCode: '0' },
      { start: 10, end: 16, command: 'two', output: '[two]', exitCode: 0, previousExitCode: '0' },
      {
        start: 19,
        end: 27,
        command: 'three',
        output: '[three]',
        exitCode: 0,
        previousExitCode: '0'
      }
    ]);
    expect(expandHeredoc(body, getEnvironment(), substitutions)).toEqual(
      'a [one] "[two]" \'[three]\''
    );
  });

  test('should skip an escaped dollar and honour escaped backslashes', async () => {
    // In a heredoc a backslash escapes '$', '`', '\\' and newline, so one backslash escapes the
    // dollar and two leave it active.
    const body = '\\$(a) \\\\$(b) \\\\\\$(c)';
    const substitutions = await resolveHeredocSubstitutions(body, run);
    expect(commands).toEqual(['b']);
    expect(substitutions.map(s => s.command)).toEqual(['b']);
    expect(expandHeredoc(body, getEnvironment(), substitutions)).toEqual('$(a) \\[b] \\$(c)');
  });

  test('should leave environment references and command output unexpanded', async () => {
    expect(await expandBody('$NAME $(x)', '$NAME')).toEqual('world $NAME');
  });

  test('should not split the output of a heredoc substitution', async () => {
    const substitutions = await resolveHeredocSubstitutions('$(x)', output('a b\n'));
    expect(substitutions).toEqual([
      { start: 0, end: 4, command: 'x', output: 'a b', exitCode: 0, previousExitCode: '0' }
    ]);
    expect(await expandBody('$(x)', 'a b\n')).toEqual('a b');
  });

  test('should use the reader for nested commands and parentheses in quotes', async () => {
    const body = '$(echo "$(date)" ")" | wc -l)';
    const substitutions = await resolveHeredocSubstitutions(body, run);
    expect(commands).toEqual(['echo "$(date)" ")" | wc -l']);
    expect(substitutions).toHaveLength(1);
    expect(substitutions[0].end).toBe(body.length);
  });

  test('should reject a substitution which is never closed', async () => {
    // An unquoted heredoc body is real syntax, so an unterminated substitution is an error.
    await expect(resolveHeredocSubstitutions('a $(b', run)).rejects.toThrow(/Unexpected end/);
    expect(commands).toEqual([]);
    await expect(resolveHeredocSubstitutions('a \\$(b', run)).resolves.toEqual([]);
  });

  test('should treat empty output as resolved, quoting and semicolons included', async () => {
    const substitutions = await resolveHeredocSubstitutions('x$(empty)y', output('\n'));
    expect(substitutions).toEqual([
      { start: 1, end: 9, command: 'empty', output: '', exitCode: 0, previousExitCode: '0' }
    ]);
    expect(await expandBody('x$(empty)y', '\n')).toEqual('xy');
    expect(await expandBody('$(x)', '$HOME; echo hi')).toEqual('$HOME; echo hi');
  });

  test('should return no substitutions for a body without them', async () => {
    const body = 'plain $HOME $((1 + 2))';
    expect(await resolveHeredocSubstitutions(body, run)).toEqual([]);
    expect(await expandBody(body, 'unused')).toEqual('plain /home/cockle $((1 + 2))');
    expect(commands).toEqual([]);
  });

  test('should strip trailing newlines from captured output', async () => {
    const substitutions = await resolveHeredocSubstitutions('$(x)', async () => ({
      output: 'line\n\n',
      exitCode: 2,
      previousExitCode: '1'
    }));
    expect(substitutions[0]).toEqual({
      start: 0,
      end: 4,
      command: 'x',
      output: 'line',
      exitCode: 2,
      previousExitCode: '1'
    });
  });
});
