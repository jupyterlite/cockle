import { History } from '../../src/history';
import { expandHistory } from '../../src/history_expansion';

function historyOf(...commands: string[]): History {
  const history = new History();
  commands.forEach(command => history.add(command));
  return history;
}

/** The line that expands to, or the error that stops it. */
function expand(line: string, ...commands: string[]): string {
  return expandHistory(line, historyOf(...commands)).text;
}

describe('expandHistory events', () => {
  test('should expand !! to the last command', () => {
    expect(expand('!!', 'echo one', 'echo two')).toBe('echo two');
    expect(expand('sudo !!', 'ls /root')).toBe('sudo ls /root');
    expect(expand('!!; !!', 'a')).toBe('a; a');
    expect(expand('echo hi!!', 'x')).toBe('echo hix');
  });

  test('should expand !string and !?string?', () => {
    const commands = ['echo a', 'ls -l', 'echo b', 'cat file'];
    expect(expand('!echo', ...commands)).toBe('echo b');
    expect(expand('!ls', ...commands)).toBe('ls -l');
    expect(expand('!?fil?', ...commands)).toBe('cat file');
    expect(expand('!?a', ...commands)).toBe('cat file');
    expect(expand('!?cho a?', ...commands)).toBe('echo a');
    expect(expand('!?l? x', ...commands)).toBe('cat file x');
  });

  test('should not expand a ! that is not an event', () => {
    const commands = ['echo hi'];
    for (const line of [
      'echo !',
      'echo hi!',
      'echo ! x',
      'echo a != b',
      'echo !=',
      '[[ ! -f x ]]',
      'echo $!',
      'echo ${!x}',
      'echo !(a)',
      "echo '!!'",
      'echo "wow!"',
      'echo \\!!',
      "echo \"it's !\" '!!'",
      'echo file[!2] [!a]*',
      'echo !;',
      'echo !"x"'
    ]) {
      expect(expand(line, ...commands)).toBe(line);
    }
    expect(expandHistory('echo hi!', historyOf('x')).changed).toBe(false);
  });

  test('should expand inside double quotes but not single quotes', () => {
    expect(expand('echo "!!"', 'a b')).toBe('echo "a b"');
    expect(expand("echo '!!' \"!!\" 'x'!!", 'a')).toBe("echo '!!' \"a\" 'x'a");
    expect(expand('echo "it\'s" !!', 'a')).toBe('echo "it\'s" a');
  });

  test('should not treat a backslash as an escape in single quotes', () => {
    expect(expand("echo 'a\\' !!", 'x')).toBe("echo 'a\\' x");
  });

  test('should not find an event for !-0', () => {
    expect(() => expand('!-0', 'x')).toThrow('event not found');
  });

  test('should say whether the line changed', () => {
    expect(expandHistory('ls', historyOf('a')).changed).toBe(false);
    expect(expandHistory('!!', historyOf('a')).changed).toBe(true);
    expect(expandHistory('ls', historyOf('a')).text).toBe('ls');
  });
});
