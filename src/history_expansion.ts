import { GeneralError } from './error_exit_code';

/** A history expansion that cannot be made, such as an event that does not exist. */
export class HistoryExpansionError extends GeneralError {}

/** Characters that end the name of an event `!string`: blanks and operators. */
const delimiters = ' \t\n;&()|<>';

/** The commands that can be referred to, and what is remembered from one expansion to the next. */
export interface IHistoryEvents {
  readonly length: number;
  at(index: number): string | null;
  /** The text of the last search `!?string?`. */
  expansion: { search?: string };
}

/** The result of expanding the events in a line. */
export interface IHistoryExpansion {
  text: string;
  /** Whether any event was replaced, so that the line is shown before it runs. */
  changed: boolean;
}

/** An event that was read: the text of the command or line that it refers to. */
interface IEvent {
  text: string;
  /** Where the event designator ends in the line. */
  end: number;
}

/**
 * Expand the history events in a command line, as readline does for bash. An event designator
 * starts with `!`, as `!!` for the last command, `!n` for command n, `!-n` for n commands back,
 * `!string` for the last that starts with string, `!?string?` for the last that has string in it,
 * and `!#` for the line so far.
 * A `!` is not an event if it is in single quotes, escaped with a backslash, followed by a blank,
 * '=', '(' or a quote, or preceded by '$' as in `$!` and `${!x}`, or by '[' as in the pattern
 * `[!a]`.
 * @throws HistoryExpansionError if there is no such event.
 */
export function expandHistory(line: string, history: IHistoryEvents): IHistoryExpansion {
  return new Expansion(line, history).run();
}

function failure(text: string, reason: string): HistoryExpansionError {
  return new HistoryExpansionError(`${text}: ${reason}`);
}

class Expansion {
  constructor(
    private readonly _line: string,
    private readonly _history: IHistoryEvents
  ) {}

  run(): IHistoryExpansion {
    let i = 0;
    while (i < this._line.length) {
      i = this._step(i);
    }
    return { text: this._result, changed: this._changed };
  }

  /** Copy the text at i to the result, or replace the event that starts there. Returns the next i. */
  private _step(i: number): number {
    const line = this._line;
    const char = line[i];
    if (char === '\\' && this._quote !== "'") {
      this._result += line.slice(i, i + 2);
      return i + 2;
    }
    if (this._quote === "'") {
      this._quote = char === "'" ? '' : this._quote;
    } else if (char === "'" || char === '"') {
      this._quote = this._quote === char ? '' : this._quote === '' ? char : this._quote;
    } else if (this._startsEvent(i)) {
      const event = this._event(i);
      if (event !== undefined) {
        this._result += event.text;
        this._changed = true;
        return event.end;
      }
    }
    this._result += char;
    return i + 1;
  }

  /** Whether the character at i is a `!` that can start an event. */
  private _startsEvent(i: number): boolean {
    const line = this._line;
    const next = line[i + 1];
    return !(
      line[i] !== '!' ||
      next === undefined ||
      ' \t\n='.includes(next) ||
      next === '(' ||
      next === '"' ||
      next === "'" ||
      line[i - 1] === '$' ||
      (line[i - 1] === '{' && line[i - 2] === '$') ||
      line[i - 1] === '['
    );
  }

  /**
   * Read the event designator that starts at i, which is a line of the history, or the line so far.
   * @returns The event, or undefined if nothing names one so that the `!` is only a character.
   */
  private _event(i: number): IEvent | undefined {
    const line = this._line;
    const history = this._history;
    let j = i + 1;
    let text: string | null;
    const designator = line[j];
    if (designator === '!') {
      text = history.at(-1);
      j++;
    } else if (designator === '#') {
      text = this._result;
      j++;
    } else if (designator === '-' && /\d/.test(line[j + 1] ?? '')) {
      const digits = /^\d+/.exec(line.slice(j + 1))![0];
      const back = Number(digits);
      text = back === 0 ? null : history.at(-back);
      j += 1 + digits.length;
    } else if (/\d/.test(designator)) {
      const digits = /^\d+/.exec(line.slice(j))![0];
      text = history.at(Number(digits));
      j += digits.length;
    } else if (designator === '?') {
      // The string ends at the next '?' or the end of the line.
      let end = line.indexOf('?', j + 1);
      end = end < 0 ? line.indexOf('\n', j + 1) : end;
      const stop = end < 0 ? line.length : end;
      const search = line.slice(j + 1, stop);
      j = end < 0 ? stop : stop + 1;
      const expansion = history.expansion;
      const matched = search === '' ? expansion.search : search;
      text = null;
      if (matched !== undefined) {
        expansion.search = matched;
        text = this._findLast(command => command.includes(matched));
      }
    } else {
      const end = this._nameEnd(j);
      if (end === j) {
        return undefined;
      }
      const search = line.slice(j, end);
      j = end;
      text = this._findLast(command => command.startsWith(search));
    }
    if (text === null) {
      throw failure(line.slice(i, j), 'event not found');
    }
    return { text, end: j };
  }

  /**
   * Where the name of an event `!string` that starts at j ends: at a delimiter, a ':', or the quote
   * that closes the string that the '!' is in.
   */
  private _nameEnd(j: number): number {
    const line = this._line;
    let end = j;
    while (
      end < line.length &&
      !delimiters.includes(line[end]) &&
      line[end] !== ':' &&
      line[end] !== this._quote
    ) {
      end++;
    }
    return end;
  }

  /** The most recent command of the history that a test accepts, or null if there is none. */
  private _findLast(test: (command: string) => boolean): string | null {
    for (let k = this._history.length - 1; k >= 0; k--) {
      const command = this._history.at(k);
      if (command !== null && test(command)) {
        return command;
      }
    }
    return null;
  }

  private _changed = false;
  private _quote = ''; // The quote that is open at the character being read.
  private _result = '';
}
