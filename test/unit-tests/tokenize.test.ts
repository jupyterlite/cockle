import { Aliases } from '../../src/aliases';
import {
  hasOpenQuoteOrSubstitution,
  isHeredocToken,
  isRedirectToken,
  readCommandSubstitution,
  redirectOperator,
  splitRedirect,
  tokenize
} from '../../src/tokenize';

function getAliases(): Aliases {
  const aliases = new Aliases();
  // Set standard aliases that are normally set in ShellImpl from cockle-config.json
  aliases.set('dir', 'dir --color=auto');
  aliases.set('grep', 'grep --color=auto');
  aliases.set('ls', 'ls --color=auto');
  aliases.set('ll', 'ls -lF');
  aliases.set('vdir', 'vdir --color=auto');
  aliases.set('vi', 'vim');
  return aliases;
}

describe('tokenize', () => {
  test('should support no tokens', () => {
    expect(tokenize('')).toEqual([]);
    expect(tokenize(' ')).toEqual([]);
    expect(tokenize('  ')).toEqual([]);
  });

  test('should support single token', () => {
    expect(tokenize('pwd')).toEqual([{ offset: 0, value: 'pwd' }]);
    expect(tokenize('grep')).toEqual([{ offset: 0, value: 'grep' }]);
  });

  test('should support single token ignoring whitespace', () => {
    expect(tokenize('ls  ')).toEqual([{ offset: 0, value: 'ls' }]);
    expect(tokenize('  ls')).toEqual([{ offset: 2, value: 'ls' }]);
    expect(tokenize(' ls   ')).toEqual([{ offset: 1, value: 'ls' }]);
  });

  test('should support multiple tokens', () => {
    expect(tokenize('ls -al; pwd')).toEqual([
      { offset: 0, value: 'ls' },
      { offset: 3, value: '-al' },
      { offset: 6, value: ';' },
      { offset: 8, value: 'pwd' }
    ]);
  });

  test('should support delimiters with and without whitespace', () => {
    expect(tokenize('ls;')).toEqual([
      { offset: 0, value: 'ls' },
      { offset: 2, value: ';' }
    ]);
    expect(tokenize(';ls')).toEqual([
      { offset: 0, value: ';' },
      { offset: 1, value: 'ls' }
    ]);
    expect(tokenize(';ls;;')).toEqual([
      { offset: 0, value: ';' },
      { offset: 1, value: 'ls' },
      { offset: 3, value: ';;' }
    ]);
    expect(tokenize('ls ; ; pwd')).toEqual([
      { offset: 0, value: 'ls' },
      { offset: 3, value: ';' },
      { offset: 5, value: ';' },
      { offset: 7, value: 'pwd' }
    ]);
    expect(tokenize('ls ;; pwd')).toEqual([
      { offset: 0, value: 'ls' },
      { offset: 3, value: ';;' },
      { offset: 6, value: 'pwd' }
    ]);
    expect(tokenize('ls;pwd')).toEqual([
      { offset: 0, value: 'ls' },
      { offset: 2, value: ';' },
      { offset: 3, value: 'pwd' }
    ]);
    expect(tokenize('ls;;pwd')).toEqual([
      { offset: 0, value: 'ls' },
      { offset: 2, value: ';;' },
      { offset: 4, value: 'pwd' }
    ]);
    expect(tokenize(' ;; ')).toEqual([{ offset: 1, value: ';;' }]);
    expect(tokenize(' ; ; ')).toEqual([
      { offset: 1, value: ';' },
      { offset: 3, value: ';' }
    ]);
  });

  test('should support pipe', () => {
    expect(tokenize('ls -l | sort')).toEqual([
      { offset: 0, value: 'ls' },
      { offset: 3, value: '-l' },
      { offset: 6, value: '|' },
      { offset: 8, value: 'sort' }
    ]);
    expect(tokenize('ls -l|sort')).toEqual([
      { offset: 0, value: 'ls' },
      { offset: 3, value: '-l' },
      { offset: 5, value: '|' },
      { offset: 6, value: 'sort' }
    ]);
  });

  test('should support redirection of stdout', () => {
    expect(tokenize('ls -l > somefile')).toEqual([
      { offset: 0, value: 'ls' },
      { offset: 3, value: '-l' },
      { offset: 6, value: '>' },
      { offset: 8, value: 'somefile' }
    ]);
    expect(tokenize('ls -l>somefile')).toEqual([
      { offset: 0, value: 'ls' },
      { offset: 3, value: '-l' },
      { offset: 5, value: '>' },
      { offset: 6, value: 'somefile' }
    ]);
    expect(tokenize('ls >> somefile')).toEqual([
      { offset: 0, value: 'ls' },
      { offset: 3, value: '>>' },
      { offset: 6, value: 'somefile' }
    ]);
    expect(tokenize('ls>>somefile')).toEqual([
      { offset: 0, value: 'ls' },
      { offset: 2, value: '>>' },
      { offset: 4, value: 'somefile' }
    ]);
    expect(tokenize('ls >>somefile')).toEqual([
      { offset: 0, value: 'ls' },
      { offset: 3, value: '>>' },
      { offset: 5, value: 'somefile' }
    ]);
    expect(tokenize('ls>> somefile')).toEqual([
      { offset: 0, value: 'ls' },
      { offset: 2, value: '>>' },
      { offset: 5, value: 'somefile' }
    ]);
  });

  test('should support redirection of stderr', () => {
    expect(tokenize('pwd 2> somefile')).toEqual([
      { offset: 0, value: 'pwd' },
      { offset: 4, value: '2>' },
      { offset: 7, value: 'somefile' }
    ]);
    expect(tokenize('pwd 2>somefile')).toEqual([
      { offset: 0, value: 'pwd' },
      { offset: 4, value: '2>' },
      { offset: 6, value: 'somefile' }
    ]);
    expect(tokenize('pwd 2>> somefile')).toEqual([
      { offset: 0, value: 'pwd' },
      { offset: 4, value: '2>>' },
      { offset: 8, value: 'somefile' }
    ]);
    expect(tokenize('pwd 2>>somefile')).toEqual([
      { offset: 0, value: 'pwd' },
      { offset: 4, value: '2>>' },
      { offset: 7, value: 'somefile' }
    ]);
  });

  test('should support redirection to a file descriptor', () => {
    expect(tokenize('pwd 2>&1')).toEqual([
      { offset: 0, value: 'pwd' },
      { offset: 4, value: '2>&' },
      { offset: 7, value: '1' }
    ]);
    expect(tokenize('pwd 1>&2')).toEqual([
      { offset: 0, value: 'pwd' },
      { offset: 4, value: '1>&' },
      { offset: 7, value: '2' }
    ]);
    expect(tokenize('pwd 1>somefile')).toEqual([
      { offset: 0, value: 'pwd' },
      { offset: 4, value: '1>' },
      { offset: 6, value: 'somefile' }
    ]);
  });

  test('should support all redirection operators', () => {
    expect(tokenize('echo a &> out')).toEqual([
      { offset: 0, value: 'echo' },
      { offset: 5, value: 'a' },
      { offset: 7, value: '&>' },
      { offset: 10, value: 'out' }
    ]);
    expect(tokenize('echo a &>> out')).toEqual([
      { offset: 0, value: 'echo' },
      { offset: 5, value: 'a' },
      { offset: 7, value: '&>>' },
      { offset: 11, value: 'out' }
    ]);
    expect(tokenize('echo a >& out')).toEqual([
      { offset: 0, value: 'echo' },
      { offset: 5, value: 'a' },
      { offset: 7, value: '>&' },
      { offset: 10, value: 'out' }
    ]);
    expect(tokenize('echo a >| out')).toEqual([
      { offset: 0, value: 'echo' },
      { offset: 5, value: 'a' },
      { offset: 7, value: '>|' },
      { offset: 10, value: 'out' }
    ]);
    expect(tokenize('cat <<< word')).toEqual([
      { offset: 0, value: 'cat' },
      { offset: 4, value: '<<<' },
      { offset: 8, value: 'word' }
    ]);
    expect(tokenize('cat 0<<<word')).toEqual([
      { offset: 0, value: 'cat' },
      { offset: 4, value: '0<<<' },
      { offset: 8, value: 'word' }
    ]);
    expect(tokenize('cat <> file')).toEqual([
      { offset: 0, value: 'cat' },
      { offset: 4, value: '<>' },
      { offset: 7, value: 'file' }
    ]);
    expect(tokenize('cat <&0')).toEqual([
      { offset: 0, value: 'cat' },
      { offset: 4, value: '<&' },
      { offset: 6, value: '0' }
    ]);
    expect(tokenize('cat <&-')).toEqual([
      { offset: 0, value: 'cat' },
      { offset: 4, value: '<&' },
      { offset: 6, value: '-' }
    ]);
    expect(tokenize('echo x 2>&-')).toEqual([
      { offset: 0, value: 'echo' },
      { offset: 5, value: 'x' },
      { offset: 7, value: '2>&' },
      { offset: 10, value: '-' }
    ]);
    expect(tokenize('echo x 21> file')).toEqual([
      { offset: 0, value: 'echo' },
      { offset: 5, value: 'x' },
      { offset: 7, value: '21>' },
      { offset: 11, value: 'file' }
    ]);
    expect(tokenize('echo abc2> file')).toEqual([
      { offset: 0, value: 'echo' },
      { offset: 5, value: 'abc2' },
      { offset: 9, value: '>' },
      { offset: 11, value: 'file' }
    ]);
    expect(tokenize('cat 2>&1-')).toEqual([
      { offset: 0, value: 'cat' },
      { offset: 4, value: '2>&' },
      { offset: 7, value: '1-' }
    ]);
    expect(tokenize('echo x 1<&2')).toEqual([
      { offset: 0, value: 'echo' },
      { offset: 5, value: 'x' },
      { offset: 7, value: '1<&' },
      { offset: 10, value: '2' }
    ]);
    expect(tokenize('echo A 2&>f5')).toEqual([
      { offset: 0, value: 'echo' },
      { offset: 5, value: 'A' },
      { offset: 7, value: '2' },
      { offset: 8, value: '&>' },
      { offset: 10, value: 'f5' }
    ]);
    expect(tokenize('echo 3>f')).toEqual([
      { offset: 0, value: 'echo' },
      { offset: 5, value: '3>' },
      { offset: 7, value: 'f' }
    ]);
    // Unchanged behaviour, guards against operator-hungry regressions.
    expect(tokenize('ls -1|sort')).toEqual([
      { offset: 0, value: 'ls' },
      { offset: 3, value: '-1' },
      { offset: 5, value: '|' },
      { offset: 6, value: 'sort' }
    ]);
    expect(tokenize('a && b')).toEqual([
      { offset: 0, value: 'a' },
      { offset: 2, value: '&&' },
      { offset: 5, value: 'b' }
    ]);
  });

  test('should support redirection of stdin', () => {
    expect(tokenize('wc -l < somefile')).toEqual([
      { offset: 0, value: 'wc' },
      { offset: 3, value: '-l' },
      { offset: 6, value: '<' },
      { offset: 8, value: 'somefile' }
    ]);
  });

  test('should support multiple redirections', () => {
    expect(tokenize('wc < input > output 2> error')).toEqual([
      { offset: 0, value: 'wc' },
      { offset: 3, value: '<' },
      { offset: 5, value: 'input' },
      { offset: 11, value: '>' },
      { offset: 13, value: 'output' },
      { offset: 20, value: '2>' },
      { offset: 23, value: 'error' }
    ]);
  });

  test('should use aliases', () => {
    const aliases = getAliases();

    expect(tokenize('ll', true, aliases)).toEqual([
      { offset: 0, value: 'ls' },
      { offset: 3, value: '--color=auto' },
      { offset: 16, value: '-lF' }
    ]);
    expect(tokenize('ll;', true, aliases)).toEqual([
      { offset: 0, value: 'ls' },
      { offset: 3, value: '--color=auto' },
      { offset: 16, value: '-lF' },
      { offset: 19, value: ';' }
    ]);
    expect(tokenize(' ll ', true, aliases)).toEqual([
      { offset: 1, value: 'ls' },
      { offset: 4, value: '--color=auto' },
      { offset: 17, value: '-lF' }
    ]);
    expect(tokenize('cat; ll', true, aliases)).toEqual([
      { offset: 0, value: 'cat' },
      { offset: 3, value: ';' },
      { offset: 5, value: 'ls' },
      { offset: 8, value: '--color=auto' },
      { offset: 21, value: '-lF' }
    ]);
    expect(tokenize('ll; cat', true, aliases)).toEqual([
      { offset: 0, value: 'ls' },
      { offset: 3, value: '--color=auto' },
      { offset: 16, value: '-lF' },
      { offset: 19, value: ';' },
      { offset: 21, value: 'cat' }
    ]);
    expect(tokenize('vi', true, aliases)).toEqual([{ offset: 0, value: 'vim' }]);
  });

  test('should not alias a quoted or escaped command word', () => {
    // bash: '"ll"' and '\ll' run a command called 'll'.
    const aliases = getAliases();
    expect(tokenize('"ll"', true, aliases)).toEqual([{ offset: 0, value: 'll', quoted: [[0, 2]] }]);
    expect(tokenize('\\ll', true, aliases)).toEqual([{ offset: 0, value: 'll', quoted: [[0, 1]] }]);
    // A quoted argument is not a command word, so the alias is not applied either.
    expect(tokenize('echo "ll"', true, aliases)).toEqual([
      { offset: 0, value: 'echo' },
      { offset: 5, value: 'll', quoted: [[0, 2]] }
    ]);
  });

  test('should only alias command words after unquoted control operators', () => {
    const aliases = getAliases();
    for (const source of [
      'echo "|" ll',
      'echo a\\| ll',
      'echo ";" ll',
      'echo >| ll',
      'echo >& ll'
    ]) {
      expect(tokenize(source, true, aliases).at(-1)?.value).toBe('ll');
    }
  });

  describe('quote handling', () => {
    test('should support matching single and double quotes', () => {
      expect(tokenize("'ls -l'")).toEqual([
        { offset: 0, value: 'ls -l', quoted: [[0, 5]], singleQuoted: [[0, 5]] }
      ]);
      expect(tokenize('"ls -l"')).toEqual([{ offset: 0, value: 'ls -l', quoted: [[0, 5]] }]);
    });

    test('should throw if end quotes missing', () => {
      expect(async () => await tokenize('"ls')).rejects.toThrow();
      expect(async () => await tokenize("'ls")).rejects.toThrow();
    });

    test('should work next to whitespace', () => {
      expect(tokenize('ls "a b"')).toEqual([
        { offset: 0, value: 'ls' },
        { offset: 3, value: 'a b', quoted: [[0, 3]] }
      ]);
      expect(tokenize('"a b" ls')).toEqual([
        { offset: 0, value: 'a b', quoted: [[0, 3]] },
        { offset: 6, value: 'ls' }
      ]);
    });

    test('should support containing the other quote type', () => {
      expect(tokenize('"xy\'s"')).toEqual([{ offset: 0, value: "xy's", quoted: [[0, 4]] }]);
      expect(tokenize("'xy\"s'")).toEqual([
        { offset: 0, value: 'xy"s', quoted: [[0, 4]], singleQuoted: [[0, 4]] }
      ]);
    });

    test('should join adjacent quoted sections', () => {
      expect(tokenize('"ls -l""h"')).toEqual([
        {
          offset: 0,
          value: 'ls -lh',
          quoted: [
            [0, 5],
            [5, 6]
          ]
        }
      ]);
    });

    test('should join a preceding non-quoted section', () => {
      expect(tokenize('ABC="ab c"')).toEqual([{ offset: 0, value: 'ABC=ab c', quoted: [[4, 8]] }]);
    });

    test('should join a following non-quoted section', () => {
      expect(tokenize('"ab c"d')).toEqual([{ offset: 0, value: 'ab cd', quoted: [[0, 4]] }]);
    });

    test('should support a complicated example', () => {
      expect(tokenize('lua -e "A=3; B=7" -v')).toEqual([
        { offset: 0, value: 'lua' },
        { offset: 4, value: '-e' },
        { offset: 7, value: 'A=3; B=7', quoted: [[0, 8]] },
        { offset: 18, value: '-v' }
      ]);
    });

    test('should preserve escaped characters in words', () => {
      expect(tokenize('echo a\\ b')[1]).toEqual({
        offset: 5,
        value: 'a b',
        quoted: [[1, 2]]
      });
      // An escaped character ends a redirection operator: '>\x' redirects to the word 'x'.
      expect(tokenize('echo >\\x')).toEqual([
        { offset: 0, value: 'echo' },
        { offset: 5, value: '>' },
        { offset: 6, value: 'x', quoted: [[0, 1]] }
      ]);
      // A quoted operator merges with what follows it into a single word.
      expect(tokenize('echo ">"\\x')[1]).toEqual({
        offset: 5,
        value: '>x',
        quoted: [
          [0, 1],
          [1, 2]
        ]
      });
      expect(tokenize('echo 2">"\\x')[1]).toEqual({
        offset: 5,
        value: '2>x',
        quoted: [
          [1, 2],
          [2, 3]
        ]
      });
      expect(tokenize('echo \\*.txt')[1]).toEqual({
        offset: 5,
        value: '*.txt',
        quoted: [[0, 1]]
      });
      expect(tokenize('echo "a\\"b"')[1]).toEqual({
        offset: 5,
        value: 'a"b',
        quoted: [
          [1, 2],
          [0, 3]
        ]
      });
      expect(tokenize("echo 'a'\\''b'")[1]).toEqual({
        offset: 5,
        value: "a'b",
        quoted: [
          [0, 1],
          [1, 2],
          [2, 3]
        ],
        singleQuoted: [
          [0, 1],
          [2, 3]
        ]
      });
      expect(tokenize('echo a\\;b')[1]).toEqual({
        offset: 5,
        value: 'a;b',
        quoted: [[1, 2]]
      });
    });

    test('should keep a quoted operator as a word', () => {
      expect(tokenize('echo ";"')[1]).toEqual({ offset: 5, value: ';', quoted: [[0, 1]] });
      expect(tokenize('echo "2">x')).toEqual([
        { offset: 0, value: 'echo' },
        { offset: 5, value: '2', quoted: [[0, 1]] },
        { offset: 8, value: '>' },
        { offset: 9, value: 'x' }
      ]);
    });

    test('should not split a quoted word at an escaped character', () => {
      // bash: 'echo "2>\$x"' prints '2>$x', the operator characters are quoted so they are not one.
      expect(tokenize('echo "2>\\$x"')[1]).toEqual({
        offset: 5,
        value: '2>$x',
        quoted: [
          [2, 3],
          [0, 4]
        ]
      });
      expect(tokenize('echo "2>\\\\x"')[1]).toEqual({
        offset: 5,
        value: '2>\\x',
        quoted: [
          [2, 3],
          [0, 4]
        ]
      });
    });

    test.each(['|', '&&', ';', '>', '2>'])(
      'should end %s before a quoted or escaped word',
      operator => {
        for (const gap of ['', ' ']) {
          for (const word of ['"cat"', '\\cat']) {
            expect(tokenize(`echo ${operator}${gap}${word}`).map(token => token.value)).toEqual([
              'echo',
              operator,
              'cat'
            ]);
          }
        }
      }
    );
  });

  test('should support multi-line input', () => {
    expect(tokenize('echo hello \\\nworld')).toEqual([
      { offset: 0, value: 'echo' },
      { offset: 5, value: 'hello' },
      { offset: 13, value: 'world' }
    ]);
    expect(tokenize('echo hello\\\nworld')).toEqual([
      { offset: 0, value: 'echo' },
      { offset: 5, value: 'helloworld' }
    ]);
    expect(tokenize('ls |\nwc')).toEqual([
      { offset: 0, value: 'ls' },
      { offset: 3, value: '|' },
      { offset: 5, value: 'wc' }
    ]);
    expect(tokenize('echo one\necho two')).toEqual([
      { offset: 0, value: 'echo' },
      { offset: 5, value: 'one' },
      { offset: 8, value: ';' },
      { offset: 9, value: 'echo' },
      { offset: 14, value: 'two' }
    ]);
    expect(tokenize('echo "hello\nworld"')).toEqual([
      { offset: 0, value: 'echo' },
      { offset: 5, value: 'hello\nworld', quoted: [[0, 11]] }
    ]);
    // A quoted pipe is a word, so the newline after it ends the command as usual.
    expect(tokenize('echo "|"\necho x')).toEqual([
      { offset: 0, value: 'echo' },
      { offset: 5, value: '|', quoted: [[0, 1]] },
      { offset: 8, value: ';' },
      { offset: 9, value: 'echo' },
      { offset: 14, value: 'x' }
    ]);
  });

  test('should continue logical operators across newlines', () => {
    expect(tokenize('true &&\nfalse ||\ntrue').map(token => token.value)).toEqual([
      'true',
      '&&',
      'false',
      '||',
      'true'
    ]);
  });

  test('should detect open quotes', () => {
    expect(hasOpenQuoteOrSubstitution('echo "hello')).toBe(true);
    expect(hasOpenQuoteOrSubstitution("echo 'hello")).toBe(true);
    expect(hasOpenQuoteOrSubstitution('echo "hello"')).toBe(false);
    expect(hasOpenQuoteOrSubstitution('echo hello')).toBe(false);
  });

  test('should detect here document operators', () => {
    expect(isHeredocToken('<<')).toBe(true);
    expect(isHeredocToken('<<-')).toBe(true);
    expect(isHeredocToken('<')).toBe(false);
    expect(isHeredocToken('<<<')).toBe(false);
    expect(isHeredocToken('<<', [])).toBe(true);
    expect(isHeredocToken('<<', [[0, 2]])).toBe(false);
    expect(isHeredocToken('<<-', [[0, 3]])).toBe(false);
  });

  test('should not start a here document from a quoted operator', () => {
    expect(tokenize('cat "<<" EOF\nbody\nEOF\n')).toEqual([
      { offset: 0, value: 'cat' },
      { offset: 4, value: '<<', quoted: [[0, 2]] },
      { offset: 9, value: 'EOF' },
      { offset: 12, value: ';' },
      { offset: 13, value: 'body' },
      { offset: 17, value: ';' },
      { offset: 18, value: 'EOF' },
      { offset: 21, value: ';' }
    ]);
  });

  test('should support here documents', () => {
    expect(tokenize('cat <<EOF\nhello\nEOF\n')).toEqual([
      { offset: 0, value: 'cat' },
      { offset: 4, value: '<<', heredoc: 'hello\n' },
      { offset: 6, value: 'EOF' },
      { offset: 9, value: ';' }
    ]);
    expect(tokenize('cat <<-EOF\n\thello\n\tEOF\n')).toEqual([
      { offset: 0, value: 'cat' },
      { offset: 4, value: '<<-', heredoc: 'hello\n' },
      { offset: 7, value: 'EOF' },
      { offset: 10, value: ';' }
    ]);
    expect(tokenize('cat <<EOF\nhi\nEOF')).toEqual([
      { offset: 0, value: 'cat' },
      { offset: 4, value: '<<', heredoc: 'hi\n' },
      { offset: 6, value: 'EOF' },
      { offset: 9, value: ';' }
    ]);
    expect(tokenize('cat <<EOF\nhi\nEOF\necho done\n')).toEqual([
      { offset: 0, value: 'cat' },
      { offset: 4, value: '<<', heredoc: 'hi\n' },
      { offset: 6, value: 'EOF' },
      { offset: 9, value: ';' },
      { offset: 17, value: 'echo' },
      { offset: 22, value: 'done' },
      { offset: 26, value: ';' }
    ]);
    expect(tokenize('cat <<-EOF')).toEqual([
      { offset: 0, value: 'cat' },
      { offset: 4, value: '<<-' },
      { offset: 7, value: 'EOF' }
    ]);
  });

  test.each(['|', '&&', '||'])('should read heredocs before continuing %s', operator => {
    const tokens = tokenize(`cat <<EOF ${operator}\nbody\nEOF\ntrue`);
    expect(tokens.map(token => token.value)).toEqual(['cat', '<<', 'EOF', operator, 'true']);
    expect(tokens[1].heredoc).toBe('body\n');
  });

  test('should not tokenize an incomplete here document body', () => {
    expect(tokenize('cat <<EOF\nhello')).toEqual([
      { offset: 0, value: 'cat' },
      { offset: 4, value: '<<' },
      { offset: 6, value: 'EOF' },
      { offset: 9, value: ';' }
    ]);
  });

  test('should record a quoted here document delimiter', () => {
    expect(tokenize('cat <<"EOF"\nbody\nEOF\n')).toEqual([
      { offset: 0, value: 'cat' },
      { offset: 4, value: '<<', heredoc: 'body\n', quotedDelimiter: true },
      { offset: 6, value: 'EOF', quoted: [[0, 3]] },
      { offset: 11, value: ';' }
    ]);
    expect(tokenize('cat <<\\EOF\nbody\nEOF\n')).toEqual([
      { offset: 0, value: 'cat' },
      { offset: 4, value: '<<', heredoc: 'body\n', quotedDelimiter: true },
      { offset: 6, value: 'EOF', quoted: [[0, 1]] },
      { offset: 10, value: ';' }
    ]);
  });

  test('should record quoted sections of tokens containing a dollar', () => {
    expect(tokenize("echo '$HOME'")).toEqual([
      { offset: 0, value: 'echo' },
      { offset: 5, value: '$HOME', quoted: [[0, 5]], singleQuoted: [[0, 5]] }
    ]);
    expect(tokenize("echo pre'$X'")).toEqual([
      { offset: 0, value: 'echo' },
      { offset: 5, value: 'pre$X', quoted: [[3, 5]], singleQuoted: [[3, 5]] }
    ]);
    expect(tokenize("echo '$X'$Y")).toEqual([
      { offset: 0, value: 'echo' },
      { offset: 5, value: '$X$Y', quoted: [[0, 2]], singleQuoted: [[0, 2]] }
    ]);
  });

  test('should record sections for a dollar adjacent to a quoted section', () => {
    expect(tokenize("echo $X'a'")).toEqual([
      { offset: 0, value: 'echo' },
      { offset: 5, value: '$Xa', quoted: [[2, 3]], singleQuoted: [[2, 3]] }
    ]);
    expect(tokenize('echo "$X"a')).toEqual([
      { offset: 0, value: 'echo' },
      { offset: 5, value: '$Xa', quoted: [[0, 2]] }
    ]);
  });

  test('should not record sections for tokens without quoted sections', () => {
    expect(tokenize('echo $HOME')).toEqual([
      { offset: 0, value: 'echo' },
      { offset: 5, value: '$HOME' }
    ]);
  });

  test('should record sections for tokens without a dollar', () => {
    expect(tokenize("echo 'plain'")).toEqual([
      { offset: 0, value: 'echo' },
      { offset: 5, value: 'plain', quoted: [[0, 5]], singleQuoted: [[0, 5]] }
    ]);
    // A token that starts inside quotes resets the section start: without it the offset of the
    // quoted section of the previous token would leak into this one.
    expect(tokenize('echo "a" \'b\'')).toEqual([
      { offset: 0, value: 'echo' },
      { offset: 5, value: 'a', quoted: [[0, 1]] },
      { offset: 9, value: 'b', quoted: [[0, 1]], singleQuoted: [[0, 1]] }
    ]);
  });
});

describe('command substitution', () => {
  test('should record a substitution in a token', () => {
    expect(tokenize('echo $(date)')).toEqual([
      { offset: 0, value: 'echo' },
      {
        offset: 5,
        value: '$(date)',
        substitutions: [{ start: 0, end: 7, command: 'date' }]
      }
    ]);
  });

  test('should keep a substitution raw and adjacent to a word', () => {
    expect(tokenize('echo pre$(date)post')[1]).toEqual({
      offset: 5,
      value: 'pre$(date)post',
      substitutions: [{ start: 3, end: 10, command: 'date' }]
    });
    // An operator ends before a substitution, as before any quoted or escaped word.
    expect(tokenize('echo hi>$(cat f)')).toEqual([
      { offset: 0, value: 'echo' },
      { offset: 5, value: 'hi' },
      { offset: 7, value: '>' },
      {
        offset: 8,
        value: '$(cat f)',
        substitutions: [{ start: 0, end: 8, command: 'cat f' }]
      }
    ]);
  });

  test('should record a substitution within double quotes', () => {
    expect(tokenize('echo "a $(date) b"')[1]).toEqual({
      offset: 5,
      value: 'a $(date) b',
      quoted: [[0, 11]],
      substitutions: [{ start: 2, end: 9, command: 'date' }]
    });
  });

  test('should not record a substitution within single quotes or after an escape', () => {
    expect(tokenize("echo '$(date)'")[1]).toEqual({
      offset: 5,
      value: '$(date)',
      quoted: [[0, 7]],
      singleQuoted: [[0, 7]]
    });
    expect(tokenize('echo \\$(date)')[1]).toEqual({
      offset: 5,
      value: '$(date)',
      quoted: [[0, 1]]
    });
    // Two backslashes leave one literal backslash, and the substitution still runs.
    expect(tokenize('echo \\\\$(date)')[1]).toEqual({
      offset: 5,
      value: '\\$(date)',
      quoted: [[0, 1]],
      substitutions: [{ start: 1, end: 8, command: 'date' }]
    });
  });

  test('should record nested substitutions and quoted parentheses', () => {
    expect(tokenize('echo $(echo $(date))')[1]).toEqual({
      offset: 5,
      value: '$(echo $(date))',
      substitutions: [{ start: 0, end: 15, command: 'echo $(date)' }]
    });
    expect(tokenize('echo $(echo ")")')[1]).toEqual({
      offset: 5,
      value: '$(echo ")")',
      substitutions: [{ start: 0, end: 11, command: 'echo ")"' }]
    });
    expect(tokenize("echo $(echo '(')")[1]).toEqual({
      offset: 5,
      value: "$(echo '(')",
      substitutions: [{ start: 0, end: 11, command: "echo '('" }]
    });
    expect(tokenize('echo $(echo \\) )')[1]).toEqual({
      offset: 5,
      value: '$(echo \\) )',
      substitutions: [{ start: 0, end: 11, command: 'echo \\) ' }]
    });
  });

  test('should not treat the content of a substitution as outer syntax', () => {
    // The quotes and operators within the command must not close the outer double quote or split
    // the token.
    expect(tokenize('echo "x$(echo "y")z" -v')).toEqual([
      { offset: 0, value: 'echo' },
      {
        offset: 5,
        value: 'x$(echo "y")z',
        quoted: [[0, 13]],
        substitutions: [{ start: 1, end: 12, command: 'echo "y"' }]
      },
      { offset: 21, value: '-v' }
    ]);
    expect(tokenize('echo $(echo a; echo b)')[1].value).toBe('$(echo a; echo b)');
  });

  test('should skip a here document body containing a parenthesis', () => {
    const source = 'echo "$(cat <<EOF\n)\nEOF\n)"';
    expect(tokenize(source)[1]).toEqual({
      offset: 5,
      value: '$(cat <<EOF\n)\nEOF\n)',
      quoted: [[0, 19]],
      substitutions: [{ start: 0, end: 19, command: 'cat <<EOF\n)\nEOF\n' }]
    });
  });

  test('should use normal quoting rules for heredoc delimiters inside substitutions', () => {
    for (const [word, delimiter] of [
      ['E"OF"', 'EOF'],
      ['")"', ')'],
      ["''", '']
    ]) {
      const source = `$(cat <<${word}\nbody)\n${delimiter}\n)`;
      expect(readCommandSubstitution(source, 0)).toBe(source.length);
      expect(tokenize(`echo "${source}"`)[1].substitutions?.[0].command).toBe(source.slice(2, -1));
    }
  });

  test('should keep the offsets of adjacent words and quoted sections', () => {
    expect(tokenize('echo "$(echo "a b")"c')).toEqual([
      { offset: 0, value: 'echo' },
      {
        offset: 5,
        value: '$(echo "a b")c',
        quoted: [[0, 13]],
        substitutions: [{ start: 0, end: 13, command: 'echo "a b"' }]
      }
    ]);
    expect(tokenize('A=$(date);echo $A')).toEqual([
      {
        offset: 0,
        value: 'A=$(date)',
        substitutions: [{ start: 2, end: 9, command: 'date' }]
      },
      { offset: 9, value: ';' },
      { offset: 10, value: 'echo' },
      { offset: 15, value: '$A' }
    ]);
  });

  test('should leave arithmetic expansion literal', () => {
    expect(tokenize('echo $((1+2))')).toEqual([
      { offset: 0, value: 'echo' },
      { offset: 5, value: '$((1+2))' }
    ]);
    expect(readCommandSubstitution('x $((1+2))', 2)).toBeUndefined();
  });

  test('should report an unterminated substitution', () => {
    expect(() => tokenize('echo $(date')).toThrow();
    expect(() => tokenize('echo "a $(date"')).toThrow();
    expect(hasOpenQuoteOrSubstitution('echo $(date')).toBe(true);
    expect(hasOpenQuoteOrSubstitution('echo $(date)')).toBe(false);
    expect(hasOpenQuoteOrSubstitution("echo '$(date)'")).toBe(false);
    expect(hasOpenQuoteOrSubstitution('echo \\$(date')).toBe(false);
    expect(tokenize('echo $(date', false)[1].value).toBe('$(date');
  });

  test('should read the end offset of a substitution', () => {
    const source = 'echo $(echo a) b';
    const end = readCommandSubstitution(source, 5);
    expect(end).toBe(14);
    expect(source.slice(7, end! - 1)).toBe('echo a');
    expect(readCommandSubstitution('echo $(echo a', 5)).toBeUndefined();
    // A quoted parenthesis does not close it.
    expect(readCommandSubstitution('x $(echo ")") y', 2)).toBe(13);
  });
});

describe('redirectOperator', () => {
  test('should remove any leading file descriptor digits', () => {
    expect(redirectOperator('>')).toBe('>');
    expect(redirectOperator('2>')).toBe('>');
    expect(redirectOperator('2>&')).toBe('>&');
    expect(redirectOperator('21>')).toBe('>');
    expect(redirectOperator('<<-')).toBe('<<-');
    expect(redirectOperator('abc2')).toBe('abc2');
  });
});

describe('isRedirectToken', () => {
  test('should recognise every redirection operator', () => {
    const operators = ['<', '<&', '<>', '<<', '<<-', '<<<', '>', '>>', '>|', '>&', '&>', '&>>'];
    operators.forEach(operator => expect(isRedirectToken(operator)).toBe(true));
  });

  test('should recognise operators preceded by a file descriptor', () => {
    const redirects = ['0<', '1>', '2>', '2>>', '1>&', '2>&', '21>', '10<&'];
    redirects.forEach(redirect => expect(isRedirectToken(redirect)).toBe(true));
  });

  test('should not recognise other tokens', () => {
    const others = ['', '2', '21', '-1', '|', '&&', ';', 'abc2'];
    others.forEach(other => expect(isRedirectToken(other)).toBe(false));
  });

  test('should not recognise an operator with a quoted character', () => {
    expect(isRedirectToken('>', [])).toBe(true);
    expect(isRedirectToken('>', [[0, 1]])).toBe(false);
    expect(isRedirectToken('2>', [[1, 2]])).toBe(false);
    expect(isRedirectToken('>>', [[0, 2]])).toBe(false);
  });
});

describe('splitRedirect', () => {
  test('should split a file descriptor from its operator', () => {
    expect(splitRedirect('1>>')).toEqual({ fd: 1, operator: '>>' });
    expect(splitRedirect('2>&')).toEqual({ fd: 2, operator: '>&' });
    expect(splitRedirect('21>')).toEqual({ fd: 21, operator: '>' });
    expect(splitRedirect('0<')).toEqual({ fd: 0, operator: '<' });
  });

  test('should default to stdout, or stdin for < operators', () => {
    expect(splitRedirect('>')).toEqual({ fd: 1, operator: '>' });
    expect(splitRedirect('&>')).toEqual({ fd: 1, operator: '&>' });
    expect(splitRedirect('>&')).toEqual({ fd: 1, operator: '>&' });
    expect(splitRedirect('<')).toEqual({ fd: 0, operator: '<' });
    expect(splitRedirect('<>')).toEqual({ fd: 0, operator: '<>' });
    expect(splitRedirect('<<<')).toEqual({ fd: 0, operator: '<<<' });
  });
});
