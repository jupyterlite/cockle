import { isHeredocToken, readHeredocBody } from './heredoc';
import { extendsRedirect } from './redirect';
import type { Aliases } from '../aliases';
import { GeneralError } from '../error_exit_code';

const delimiters = ';&|><';
const whitespace = ' ';
const commandOperators = [';', '&', '&&', '||', '|'];

export type Token = {
  // Stores offset into source string for error reporting.
  offset: number;
  value: string;
  // Body of a here document, set on '<<' and '<<-' tokens once the delimiter line has been read.
  heredoc?: string;
  // Set on '<<' and '<<-' tokens whose delimiter word contained a quoted section. As in bash, that
  // makes the here document body literal, without it the body is expanded but not split.
  quotedDelimiter?: boolean;
  // Value offsets [start, end) of quoted sections and escaped characters. A '$' reference does
  // not span a section boundary, including an empty quoted section.
  quoted?: [number, number][];
  // Subset of 'quoted' for single-quoted sections: '$' references within them are not expanded.
  singleQuoted?: [number, number][];
  // Top-level `$(...)` occurrences in the value, whose raw text is preserved in the value.
  substitutions?: CommandSubstitution[];
};

/** A `$(...)` command substitution within a token value. `start` and `end` are value offsets,
 * with `end` exclusive and spanning the entire raw `$(...)`. `command` is the raw text between
 * the parentheses. `output` is set once the command has run; `exitCode` is its status and
 * `previousExitCode` the value of `$?` before it ran, both set by the resolver. */
export type CommandSubstitution = {
  start: number;
  end: number;
  command: string;
  output?: string;
  exitCode?: number;
  previousExitCode?: string;
};

/** A here document whose delimiter word has been read but whose body has not yet. */
interface IPendingHeredoc {
  token: Token;
  delimiter: string;
  stripTabs: boolean;
}

export function tokenize(source: string, throwErrors: boolean = true, aliases?: Aliases): Token[] {
  return _runTokenizer(source, throwErrors, aliases).tokens;
}

function _runTokenizer(source: string, throwErrors: boolean, aliases?: Aliases): Tokenizer {
  const tokenizer = new Tokenizer(source, throwErrors, aliases);
  tokenizer.run();
  return tokenizer;
}

/**
 * Read a `$(...)` command substitution that starts with a `$` at offset start.
 * @returns The exclusive offset just after the matching ')', or undefined if the source ends
 * before the substitution is closed. The command text is `source.slice(start + 2, end - 1)`.
 */
export function readCommandSubstitution(source: string, start: number): number | undefined {
  if (source[start + 2] === '(') {
    // Arithmetic expansion, which this shell does not support and leaves literal.
    return undefined;
  }
  return new Tokenizer(source, false).scanSubstitution(start + 2).end;
}

/** Whether the source contains a `$(...)` substitution which is not yet closed. */
export function hasOpenSubstitution(source: string): boolean {
  return _runTokenizer(source, false).openSubstitution;
}

/**
 * Whether the source ends inside a quoted section, so that further input is required.
 */
export function hasOpenQuote(source: string): boolean {
  return _runTokenizer(source, false).openQuote !== '';
}

/** The result of scanning a `$(...)` substitution. `end` is the exclusive offset after its
 * closing parenthesis, or undefined if the source ends first, in which case `quote` is the quote
 * character left open by the incomplete command, if any. */
type SubstitutionScan = { end?: number; quote: string };

enum CharType {
  None,
  Delimiter,
  DoubleQuote,
  SingleQuote,
  Whitespace,
  Other
}

class Tokenizer {
  constructor(
    source: string,
    readonly throwErrors: boolean,
    readonly aliases?: Aliases
  ) {
    this._source = source;
    this._tokens = [];
  }

  /** Reuse the normal quote, escape and heredoc rules while finding the enclosing ')'. */
  scanSubstitution(index: number): SubstitutionScan {
    this._index = index - 1;
    let depth = 0;
    while (this._index < this._source.length && !this._endSubstitution) {
      const next = this._index + 1;
      const char = this._source[next];
      if (this._endQuote === '') {
        if (char === '(') {
          depth++;
        } else if (char === ')') {
          if (depth === 0) {
            return { end: next + 1, quote: '' };
          }
          depth--;
        }
      }
      this._next();
    }
    return { quote: this._endQuote };
  }

  run() {
    while (this._index <= this._source.length) {
      this._next();
    }

    if (this.throwErrors) {
      if (this._endQuote !== '') {
        throw new GeneralError('Tokenize error, expected end quote ' + this._endQuote);
      }
      if (this._endSubstitution) {
        throw new GeneralError('Tokenize error, expected end of command substitution');
      }
    }
  }

  get tokens(): Token[] {
    return this._tokens;
  }

  /** End quote if the source ended within a quoted section, otherwise an empty string. */
  get openQuote(): string {
    return this._endQuote;
  }

  /** Whether the source ended within a `$(...)` substitution. */
  get openSubstitution(): boolean {
    return this._endSubstitution;
  }

  private _addToken(): boolean {
    const offset = this._offset;
    const value = this._value;

    // bash does not expand an alias whose name is quoted or escaped: '"ll"' and '\ll' run a
    // command called 'll'.
    if (this.aliases !== undefined && offset !== this._aliasOffset && this._quoted.length === 0) {
      const previous = this._tokens.at(-1);
      const isCommand =
        previous === undefined ||
        (!previous.quoted?.length && commandOperators.includes(previous.value));

      if (isCommand) {
        const alias = this.aliases.getRecursive(value);
        if (alias !== undefined) {
          // Replace token with its alias and set state to beginning of it to re-tokenize.
          const n = value.length;
          this._offset = -1;
          this._index = offset - 1;
          this._aliasOffset = offset; // Do not attempt to alias this token again.
          this._source = this._source.slice(0, offset) + alias + this._source.slice(offset + n);
          this._prevChar = '';
          this._prevCharType = CharType.None;
          this._value = '';
          this._endQuote = '';
          this._quoted = [];
          this._singleQuoted = [];
          this._substitutions = [];
          return false;
        }
      }
    }

    const token: Token = { offset, value };
    if (this._quoted.length > 0) {
      token.quoted = this._quoted;
    }
    if (this._singleQuoted.length > 0) {
      token.singleQuoted = this._singleQuoted;
    }
    if (this._substitutions.length > 0) {
      token.substitutions = this._substitutions;
    }
    this._quoted = [];
    this._singleQuoted = [];
    this._substitutions = [];
    this._tokens.push(token);

    // A token following a here document operator is its delimiter word.
    const previous: Token | undefined = this._tokens.at(-2);
    if (previous !== undefined && isHeredocToken(previous.value, previous.quoted)) {
      if (token.quoted !== undefined) {
        previous.quotedDelimiter = true;
      }
      this._pendingHeredocs.push({
        token: previous,
        delimiter: value,
        stripTabs: previous.value.endsWith('-')
      });
    }

    this._endQuote = '';
    return true;
  }

  private _getCharType(char: string): CharType {
    if (whitespace.includes(char)) {
      return CharType.Whitespace;
    } else if (delimiters.includes(char)) {
      return CharType.Delimiter;
    } else if (char === "'") {
      return CharType.SingleQuote;
    } else if (char === '"') {
      return CharType.DoubleQuote;
    } else {
      return CharType.Other;
    }
  }

  private _endQuoteFromCharType(charType: CharType): string {
    if (charType === CharType.DoubleQuote) {
      return '"';
    } else if (charType === CharType.SingleQuote) {
      return "'";
    } else {
      return '';
    }
  }

  private _next() {
    const i = ++this._index;
    const char = i < this._source.length ? this._source[i] : ' ';
    let charType = this._getCharType(char);
    const endQuote = this._endQuoteFromCharType(charType);

    if (char === '\\' && this._endQuote !== "'" && this._source[i + 1] === '\n') {
      // Backslash-newline is a line continuation outside single quotes.
      this._index++; // Also skip the newline.
      return;
    }

    if (char === '\n' && this._endQuote === '') {
      this._newline();
      return;
    }

    const escapedChar: string | undefined = this._source[i + 1];
    // A `$(...)` substitution, but not an arithmetic expansion `$((`, which stays literal; '$'
    // is literal inside single quotes.
    const substitution: boolean =
      char === '$' &&
      this._source[i + 1] === '(' &&
      this._source[i + 2] !== '(' &&
      this._endQuote !== "'";
    if (
      this._offset >= 0 &&
      this._endQuote === '' &&
      this._prevCharType === CharType.Delimiter &&
      (endQuote !== '' || char === '\\' || substitution)
    ) {
      // An operator ends before a quoted, escaped or substituted word, not just before
      // whitespace: '2>$(cmd)', '2>"file"'.
      if (!this._addToken()) {
        return;
      }
      this._offset = -1;
    }

    if (substitution) {
      if (this._offset < 0) {
        this._offset = i;
        this._value = '';
      }
      const scan = new Tokenizer(this._source, false).scanSubstitution(i + 2);
      if (scan.end === undefined) {
        // Consume the rest of the source and report it as an unterminated substitution. Its
        // value stays raw but it is not recorded, as there is no output to expand.
        this._value += this._source.slice(i);
        this._index = this._source.length;
        this._endSubstitution = true;
        // Report a quote left open within the substitution, while an enclosing quote stays open
        // too: 'echo "$(date' ends inside both.
        if (scan.quote !== '') {
          this._endQuote = scan.quote;
        }
        return;
      }
      const end = scan.end;
      const start = this._value.length;
      const raw = this._source.slice(i, end);
      this._value += raw;
      this._substitutions.push({ start, end: start + raw.length, command: raw.slice(2, -1) });
      // The command text is not shell syntax for the outer tokenizer, so its quotes, escapes and
      // operators do not affect the token it appears in.
      this._index = end - 1;
      this._prevChar = ')';
      this._prevCharType = CharType.Other;
      return;
    }

    if (
      char === '\\' &&
      this._endQuote !== "'" &&
      escapedChar !== undefined &&
      (this._endQuote === '' || '$`"\\'.includes(escapedChar))
    ) {
      // A backslash removes itself and quotes the next character: outside quotes it works for any
      // character, and within double quotes for the characters which are special there.
      if (this._offset < 0) {
        this._offset = i;
        this._value = '';
      }
      const start = this._value.length;
      this._quoted.push([start, start + 1]);
      this._value += escapedChar;
      this._index = i + 1;
      this._prevChar = escapedChar;
      this._prevCharType = CharType.Other;
      return;
    }

    if (this._offset >= 0) {
      // In token.
      if (this._endQuote) {
        // In quoted section, continue until reach end quote.
        if (char !== this._endQuote) {
          this._value += char;
        } else {
          if (this._endQuote === "'") {
            this._singleQuoted.push([this._quoteStart, this._value.length]);
          }
          this._quoted.push([this._quoteStart, this._value.length]);
          this._endQuote = '';
          charType = CharType.Other;
        }
      } else if (endQuote) {
        // Start quoted section within current token.
        this._endQuote = endQuote;
        this._quoteStart = this._value.length;
      } else if (charType === CharType.Whitespace) {
        // Finish current token.
        if (this._addToken()) {
          this._offset = -1;
        }
      } else if (
        charType !== this._prevCharType ||
        (charType === CharType.Delimiter && char !== this._prevChar)
      ) {
        if (this._quoted.length === 0 && extendsRedirect(this._value, char)) {
          // Continue a redirection operator, e.g. the '>' after '2' or the '&' after '>'.
          this._value += char;
          charType = CharType.Delimiter;
        } else if (this._addToken()) {
          // Finish current token and start new one.
          this._offset = i;
          this._value = char;
        }
      } else {
        // Continue in current token.
        this._value += char;
      }
    } else {
      // Not in token.
      if (charType !== CharType.Whitespace) {
        // Start new token.
        this._offset = i;
        this._endQuote = endQuote;
        this._value = this._endQuote === '' ? char : '';
        if (this._endQuote !== '') {
          this._quoteStart = 0; // The value is empty at the start of a token.
        }
      }
    }
    this._prevChar = char;
    this._prevCharType = charType;
  }

  /** Handle a newline that is not within a quoted section. */
  private _newline(): void {
    if (this._offset >= 0 && !this._addToken()) {
      // Alias substitution modified the source, the newline will be handled again.
      return;
    }
    this._offset = -1;

    const last = this._tokens.at(-1);
    const continues =
      last !== undefined &&
      !last.quoted?.length &&
      (last.value === '|' || last.value === '&&' || last.value === '||');
    if (!continues) {
      this._tokens.push({ offset: this._index, value: ';' });
    }

    if (this._pendingHeredocs.length > 0) {
      this._readHeredocs();
    }
  }

  /** Read the bodies of pending here documents, which start after the command line. */
  private _readHeredocs(): void {
    while (this._pendingHeredocs.length > 0) {
      const { token, delimiter, stripTabs } = this._pendingHeredocs[0];
      const heredoc = readHeredocBody(this._source, this._index, delimiter, stripTabs);
      if (heredoc === undefined) {
        // The terminating delimiter line has not been read yet. Stop tokenizing as the
        // remainder of the source is here document content.
        this._index = this._source.length;
        return;
      } else {
        token.heredoc = heredoc.body;
        this._index = heredoc.end;
        this._pendingHeredocs.shift();
      }
    }
  }

  private _source: string;
  private _tokens: Token[];

  // Tokenizer state.
  private _prevChar: string = '';
  private _prevCharType: CharType = CharType.None;
  private _index: number = -1; // Index into source string.
  private _offset: number = -1; // Offset of start of current token, -1 if not in token.
  private _aliasOffset: number = -1;
  private _value: string = ''; // Current token.
  private _quoted: [number, number][] = []; // Quoted sections of current token.
  private _singleQuoted: [number, number][] = []; // Single-quoted sections of current token.
  private _quoteStart: number = 0; // Value offset of start of current quoted section.
  private _substitutions: CommandSubstitution[] = []; // Substitutions in current token.
  private _endQuote: string = ''; // End quote if in quoted section, otherwise emptry string.
  private _endSubstitution: boolean = false; // Source ended within a command substitution.
  private _pendingHeredocs: IPendingHeredoc[] = [];
}
