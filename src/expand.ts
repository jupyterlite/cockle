import { GeneralError } from './error_exit_code';
import type { CommandSubstitution, Token } from './tokenize';
import { readCommandSubstitution } from './tokenize';

/**
 * Regular expression for a valid environment variable name.
 */
export const nameRegex: RegExp = /^[A-Za-z_][A-Za-z0-9_]*/;

/** The end offset and replacement text of the variable reference at index, if there is one.
 * @param value The string containing the potential variable reference.
 * @param index The index of the '$' character starting the reference.
 * @param environment The environment mapping variable names to their values.
 * @param quoted An array of quoted sections in the string.
 * @param exitCode The current value of `$?`, which a command substitution earlier in the value
 * may have updated.
 * @returns A tuple containing the end offset and replacement text of the variable reference, or undefined if there is no valid reference at the given index.
 */
function _reference(
  value: string,
  index: number,
  environment: ReadonlyMap<string, string>,
  quoted: [number, number][] | undefined,
  exitCode: string
): [number, string] | undefined {
  // Stop at the next quote or escape boundary, including empty quoted sections.
  let stop = value.length;
  if (quoted !== undefined) {
    const context = quoted.find(([start, end]) => index >= start && index < end);
    stop = context?.[1] ?? stop;
    for (const [start] of quoted) {
      if (start > index && start < stop) {
        stop = start;
      }
    }
  }
  if (index + 1 >= stop) {
    return undefined;
  }
  if (value[index + 1] === '{') {
    const end: number = value.indexOf('}', index + 2);
    if (end < 0) {
      // Unterminated '${'.
      return undefined;
    }
    const name: string = value.slice(index + 2, end);
    const replacementText: string = name === '?' ? exitCode : (environment.get(name) ?? '');
    return [end + 1, replacementText];
  }
  if (value[index + 1] === '?') {
    // '$?' is not a valid variable name so it needs handling here rather than via nameRegex.
    return [index + 2, exitCode];
  }
  const match: RegExpExecArray | null = nameRegex.exec(value.slice(index + 1, stop));
  if (match === null) {
    return undefined;
  }
  return [index + 1 + match[0].length, environment.get(match[0]) ?? ''];
}

/** The result of expanding a value: the expanded text and, for each character of it, whether that
 * character came from an unquoted `$NAME` reference. Such a character is a candidate for word
 * splitting, whereas a literal or quoted character is not. `quoted` is true for each character
 * which was quoted or escaped in the source, so it is literal rather than a wildcard
 * metacharacter for filename expansion.
 */
export type Expansion = { text: string; expandable: boolean[]; quoted: boolean[] };

/** A field of a command after expansion and word splitting. `quoted` is aligned with `text` and
 * true for each character that was quoted or escaped in the source, so `*`, `?` and `[` within a
 * quoted or escaped section are not wildcard metacharacters.
 */
export type Field = { text: string; quoted: boolean[] };

/** A mask of length `length` which is true at each character within one of the sections. */
function _sectionMask(length: number, sections: [number, number][] = []): boolean[] {
  const mask: boolean[] = new Array<boolean>(length).fill(false);
  for (const [start, end] of sections) {
    const endIndex = Math.min(end, length);
    for (let i = start; i < endIndex; i++) {
      mask[i] = true;
    }
  }
  return mask;
}

/** Where a `~` is expanded to $HOME: at the start of a word, or in the value of a `NAME=value`
 * assignment where it can be at the start of the value or follow a ':', as in `PATH=~/a:~/b`.
 */
type TildeMode = 'word' | 'assignment';

/**
 * Whether the '~' at index is expanded to $HOME, as bash does for a tilde on its own. It must be
 * unquoted, at a position allowed by the mode, and followed by the end of the value or an unquoted
 * '/' (or ':' in an assignment). So `~` and `~/x` are expanded whereas `'~'`, `~"/x"`, `a~` and
 * `~name` are not.
 * @param value The string containing the '~'.
 * @param index The index of the '~' character.
 * @param mode Where in the value a '~' is expanded.
 * @param quoted An array of quoted sections in the string.
 * @returns True if the '~' is to be expanded.
 */
function _isTilde(
  value: string,
  index: number,
  mode: TildeMode,
  quoted?: [number, number][]
): boolean {
  const isQuoted = (i: number): boolean =>
    quoted?.some(([start, end]) => i >= start && i < end) ?? false;
  const assignment: boolean = mode === 'assignment';
  const first: number = assignment ? value.indexOf('=') + 1 : 0;
  const atStart: boolean =
    index === first ||
    (assignment && index > first && value[index - 1] === ':' && !isQuoted(index - 1));
  const next: string | undefined = value[index + 1];
  const atEnd: boolean =
    next === undefined || ((assignment ? '/:' : '/').includes(next) && !isQuoted(index + 1));
  return atStart && atEnd && !isQuoted(index);
}

/**
 * Expand `$NAME`, `${NAME}` and `$?` references; unset variables become empty strings.
 * Token escapes have already been removed. Raw strings and heredoc bodies are unescaped here.
 * @param value The text to expand.
 * @param environment The environment mapping variable names to their values.
 * @param quoted Token quoting ranges, including escaped characters.
 * @param singleQuoted An array of single-quoted sections in the string.
 * @param heredoc Whether the value is the body of a here document. Its backslashes quote only '$',
 * '`', '\\' and newline, and its text is never split into fields.
 * @param tilde Where a `~` is expanded to $HOME, or undefined to not expand it. The expanded text
 * is literal, so it is neither split into fields nor a wildcard. If HOME is unset the `~` is left
 * untouched.
 * @param substitutions Command substitutions recorded at their value offsets with their output
 * already resolved. Each is replaced once by its output, which is never rescanned.
 * @returns The expanded text, a mask of the characters which came from an unquoted reference, and
 * a mask of the characters which were quoted or escaped in the source.
 */
function _expand(
  value: string,
  environment: ReadonlyMap<string, string>,
  quoted?: [number, number][],
  singleQuoted?: [number, number][],
  heredoc: boolean = false,
  tilde?: TildeMode,
  substitutions?: CommandSubstitution[]
): Expansion {
  // A substitution's span always starts with '$', so this also covers resolved output.
  if (!value.includes('$') && !value.includes('\\') && !value.includes('~')) {
    return {
      text: value,
      expandable: new Array<boolean>(value.length).fill(false),
      quoted: _sectionMask(value.length, quoted)
    };
  }

  const isInSection = (index: number, sections?: [number, number][]): boolean =>
    sections?.some(([start, end]) => index >= start && index < end) ?? false;

  let substitutionIndex = 0;

  // '$?' follows lexical order: references before a substitution see the status it replaced, and
  // those after it see its exit code.
  let exitCode: string = substitutions?.[0]?.previousExitCode ?? environment.get('?') ?? '0';

  let text: string = '';
  const expandable: boolean[] = [];
  const quotedMask: boolean[] = [];
  let index: number = 0;
  while (index < value.length) {
    const char: string = value[index];
    const next: string | undefined = value[index + 1];
    const substitution = substitutions?.[substitutionIndex];
    if (substitution?.start === index) {
      // Emit captured output once, without interpreting its contents as shell syntax.
      if (substitution.output === undefined) {
        throw new GeneralError(`Unresolved command substitution at offset ${index}`);
      }
      const output = substitution.output;
      const quotedOutput = isInSection(index, quoted);
      text += output;
      for (let i = 0; i < output.length; i++) {
        expandable.push(!quotedOutput && !heredoc);
        quotedMask.push(quotedOutput);
      }
      index = substitution.end;
      exitCode = String(substitution.exitCode ?? exitCode);
      substitutionIndex++;
      continue;
    }
    const singleQuotedAtIndex: boolean = isInSection(index, singleQuoted);
    const doubleQuotedAtIndex: boolean = !singleQuotedAtIndex && isInSection(index, quoted);
    // Token escapes are recorded in 'quoted'; only raw strings need backslash removal here.
    if (
      char === '\\' &&
      next !== undefined &&
      quoted === undefined &&
      !singleQuotedAtIndex &&
      (!heredoc || '$`\\\n'.includes(next))
    ) {
      // The escaped character is literal, so it is not a wildcard metacharacter.
      text += next;
      expandable.push(false);
      quotedMask.push(true);
      index += 2;
      continue;
    }

    if (char === '~' && tilde !== undefined && _isTilde(value, index, tilde, quoted)) {
      const home: string | undefined = environment.get('HOME');
      if (home !== undefined) {
        text += home;
        for (let i = 0; i < home.length; i++) {
          expandable.push(false);
          quotedMask.push(true);
        }
        index++;
        continue;
      }
    }

    if (char !== '$' || singleQuotedAtIndex) {
      text += char;
      expandable.push(false);
      quotedMask.push(isInSection(index, quoted));
      index++;
      continue;
    }

    const reference: [number, string] | undefined = _reference(
      value,
      index,
      environment,
      quoted,
      exitCode
    );
    if (reference === undefined) {
      text += char;
      expandable.push(false);
      quotedMask.push(isInSection(index, quoted));
      index++;
    } else {
      text += reference[1];
      // A reference inside double quotes or a here document is not a split point, and its value
      // is literal. An unquoted reference does not quote its value, so a wildcard in it is still
      // a wildcard: as in bash, 'A=f*; echo $A' expands filenames but 'A=f*; echo "$A"' does not.
      const splittable: boolean = !doubleQuotedAtIndex && !heredoc;
      for (let i = 0; i < reference[1].length; i++) {
        expandable.push(splittable);
        quotedMask.push(doubleQuotedAtIndex);
      }
      index = reference[0];
    }
  }
  return { text, expandable, quoted: quotedMask };
}

/** The outcome of running a command for a substitution. */
export type SubstitutionResult = {
  /** Raw stdout of the command. */
  output: string;
  /** Exit code of the command, which becomes the value of `$?` after the substitution. */
  exitCode: number;
  /** Value of `$?` before the command ran, seen by references before the substitution. */
  previousExitCode: string;
};

/** The command-substitution state a run callback reports back to the resolver. */
type RunCommand = (command: string) => Promise<SubstitutionResult>;

/** Run a substitution's command and attach its output and status, stripping trailing newlines. */
async function _resolve(
  run: RunCommand,
  substitution: CommandSubstitution
): Promise<CommandSubstitution> {
  const result: SubstitutionResult = await run(substitution.command);
  return {
    ...substitution,
    // bash strips every trailing newline from captured output, and only those.
    output: result.output.replace(/\n+$/, ''),
    exitCode: result.exitCode,
    previousExitCode: result.previousExitCode
  };
}

/**
 * Resolve the command substitutions recorded in a token, running each command in order.
 * @param token The token whose substitutions should be resolved.
 * @param run Runs an isolated command and resolves to its output and status.
 * @returns The token with `output`, `exitCode` and `previousExitCode` set on copies of its
 * substitution entries. The argument is returned unchanged if it has no substitutions, and the
 * original is never modified so that it can be reused.
 */
export async function resolveSubstitutions(token: Token, run: RunCommand): Promise<Token> {
  if (!token.substitutions?.length) {
    return token;
  }
  const substitutions: CommandSubstitution[] = [];
  for (const substitution of token.substitutions) {
    substitutions.push(await _resolve(run, substitution));
  }
  return { ...token, substitutions };
}

/**
 * Find the command substitutions in a here document body and resolve their output. Quotes are
 * ordinary text in a here document, so a substitution inside them is still a substitution. A
 * backslash there escapes only '$', '`', '\\' and newline, so `\$(` is literal and `\\\\$(` is not.
 * @param value The here document body.
 * @param run Runs an isolated command and resolves to its output and status.
 * @returns The top-level substitutions in source order, with their output resolved and trailing
 * newlines stripped.
 * @throws GeneralError if the body contains a substitution which is never closed.
 */
export async function resolveHeredocSubstitutions(
  value: string,
  run: RunCommand
): Promise<CommandSubstitution[]> {
  const substitutions: CommandSubstitution[] = [];
  let index: number = 0;
  while (index < value.length) {
    const char: string = value[index];
    if (char === '\\' && '$`\\\n'.includes(value[index + 1] ?? '')) {
      // The escaped character is literal, so an escaped '$(' is not a substitution.
      index += 2;
      continue;
    }
    if (char !== '$' || value[index + 1] !== '(' || value[index + 2] === '(') {
      index++;
      continue;
    }
    const end: number | undefined = readCommandSubstitution(value, index);
    if (end === undefined) {
      // An unquoted heredoc body is real syntax, so an unterminated substitution is an error.
      throw new GeneralError('Unexpected end of here document in command substitution');
    }
    substitutions.push(
      await _resolve(run, { start: index, end, command: value.slice(index + 2, end - 1) })
    );
    index = end;
  }
  return substitutions;
}

/**
 * Expand environment variable references in a here document body, which is expanded but not split
 * into fields. A quoted delimiter makes the body literal and so does not call this.
 * @param value The here document body.
 * @param environment The environment mapping variable names to their values.
 * @param substitutions Command substitutions in the body, with their output resolved by
 * `resolveHeredocSubstitutions`.
 * @returns The body with environment variable references expanded.
 */
export function expandHeredoc(
  value: string,
  environment: ReadonlyMap<string, string>,
  substitutions?: CommandSubstitution[]
): string {
  return _expand(value, environment, undefined, undefined, true, undefined, substitutions).text;
}

/**
 * Expand environment variable references in a string
 * @param value The string containing the potential variable references.
 * @param environment The environment mapping variable names to their values.
 * @returns The string with environment variable references expanded.
 */
export function expandString(value: string, environment: ReadonlyMap<string, string>): string {
  return _expand(value, environment).text;
}

/**
 * Expand a prompt string such as PS1. Supports the bash prompt escapes `\w` for the current
 * directory with a leading $HOME replaced by `~`, and `\W` for the last component of that,
 * followed by expansion of environment variable references.
 * @param value The prompt string.
 * @param environment The environment mapping variable names to their values.
 * @returns The prompt to display.
 */
export function expandPrompt(value: string, environment: ReadonlyMap<string, string>): string {
  const decoded = value.replace(/\\([\\wW])/g, (match: string, char: string) => {
    if (char === '\\') {
      // An escaped backslash, so a following 'w' or 'W' is not a prompt escape.
      return match;
    }
    const home = environment.get('HOME');
    let dir = environment.get('PWD') ?? '';
    if (home && (dir === home || dir.startsWith(home + '/'))) {
      dir = '~' + dir.slice(home.length);
    }
    if (char === 'W' && dir !== '/') {
      dir = dir.slice(dir.lastIndexOf('/') + 1);
    }
    // Escape so that a '$' or '\' in the directory name is not expanded below.
    return dir.replace(/[\\$]/g, '\\$&');
  });
  return expandString(decoded, environment);
}

/**
 * Expand environment variable references in a token, ignoring references within its
 * single-quoted sections, and a leading unquoted `~` to $HOME.
 * @param token The token containing the potential variable references.
 * @param environment The environment mapping variable names to their values.
 * @returns The string with environment variable references expanded.
 */
export function expandToken(token: Token, environment: ReadonlyMap<string, string>): string {
  return _expand(
    token.value,
    environment,
    token.quoted,
    token.singleQuoted,
    false,
    'word',
    token.substitutions
  ).text;
}

/**
 * Expand a `NAME=value` assignment token. This is the same as expandToken except that an unquoted
 * `~` is expanded to $HOME at the start of the value and after each ':' in it, so that
 * `PATH=~/a:~/b` expands both.
 * @param token The assignment token containing the potential variable references.
 * @param environment The environment mapping variable names to their values.
 * @returns The whole `NAME=value` string with its value expanded.
 */
export function expandAssignment(token: Token, environment: ReadonlyMap<string, string>): string {
  return _expand(
    token.value,
    environment,
    token.quoted,
    token.singleQuoted,
    false,
    'assignment',
    token.substitutions
  ).text;
}

/**
 * Expand a token and split it into fields as the shell does for an unquoted expansion, keeping
 * for each field a mask of the characters that were quoted or escaped in the source. An unquoted
 * reference to a value containing whitespace produces several fields, whereas the same reference
 * in quotes or a literal space in the source does not.
 * @param token The token containing the potential variable references.
 * @param environment The environment mapping variable names to their values.
 * @returns The fields of the expanded token with their quoting masks, empty if the token expands
 * to nothing.
 */
export function splitTokenFields(token: Token, environment: ReadonlyMap<string, string>): Field[] {
  if (!token.value.includes('$') && !token.value.includes('\\') && !token.value.includes('~')) {
    if (token.value === '') {
      return token.quoted?.length ? [{ text: '', quoted: [] }] : [];
    }
    return [{ text: token.value, quoted: _sectionMask(token.value.length, token.quoted) }];
  }

  const { text, expandable, quoted } = _expand(
    token.value,
    environment,
    token.quoted,
    token.singleQuoted,
    false,
    'word',
    token.substitutions
  );
  if (text === '') {
    // bash: 'E=; $E' gives no fields, '"$E"' gives one empty field.
    return token.quoted?.length ? [{ text: '', quoted: [] }] : [];
  }

  const fields: Field[] = [];
  let field: string = '';
  let fieldQuoted: boolean[] = [];
  let index: number = 0;
  while (index < text.length) {
    if (' \t\n'.includes(text[index]) && expandable[index]) {
      // The start of a whitespace run produced by expansion is a field separator. A run which
      // includes any literal or quoted character is not, so 'x$A' with A=' y' is one field.
      let end: number = index;
      while (end < text.length && ' \t\n'.includes(text[end]) && expandable[end]) {
        end++;
      }
      fields.push({ text: field, quoted: fieldQuoted });
      field = '';
      fieldQuoted = [];
      index = end;
    } else {
      field += text[index];
      fieldQuoted.push(quoted[index]);
      index++;
    }
  }
  fields.push({ text: field, quoted: fieldQuoted });

  // A field which is empty was produced only by expansion, so bash discards it: 'x$A' with A=' '
  // is one field. A quoted section keeps one empty field, so '"$E"' with E unset is one field.
  const nonEmpty: Field[] = fields.filter(f => f.text !== '');
  return nonEmpty.length > 0 ? nonEmpty : token.quoted?.length ? [{ text: '', quoted: [] }] : [];
}

/**
 * Expand a token and split it into fields as the shell does for an unquoted expansion. An
 * unquoted reference to a value containing whitespace produces several fields, whereas the same
 * reference in quotes or a literal space in the source does not.
 * @param token The token containing the potential variable references.
 * @param environment The environment mapping variable names to their values.
 * @returns The fields of the expanded token, which is empty if the token expands to nothing.
 */
export function splitToken(token: Token, environment: ReadonlyMap<string, string>): string[] {
  return splitTokenFields(token, environment).map(field => field.text);
}

/**
 * Expand environment variable references in command arguments, splitting each token into fields
 * and keeping the quoting of each field for callers such as filename expansion.
 * @param tokens The array of tokens containing the potential variable references.
 * @param environment The environment mapping variable names to their values.
 * @returns The fields of the expanded tokens with their quoting masks.
 */
export function expandFields(tokens: Token[], environment: ReadonlyMap<string, string>): Field[] {
  return tokens.flatMap(token => splitTokenFields(token, environment));
}
