import { FindCommandError, RunCommandError } from '../../src/error_exit_code';

describe('FindCommandError', () => {
  test('should show non-printable characters as escape codes', () => {
    expect(new FindCommandError('\x01ls​').message).toEqual(
      "'\\u0001ls\\u200b': command not found"
    );
  });

  test('should leave printable characters unchanged', () => {
    expect(new FindCommandError('abc£🚀').message).toEqual("'abc£🚀': command not found");
  });
});

describe('RunCommandError', () => {
  test('should use error text if present', () => {
    expect(new RunCommandError('abc', 'some error').message).toEqual('some error');
  });

  test('should use command name if no error text', () => {
    expect(new RunCommandError('abc').message).toEqual("'abc': command failed");
  });

  test('should use command name if error text is empty', () => {
    expect(new RunCommandError('abc', '').message).toEqual("'abc': command failed");
  });
});
