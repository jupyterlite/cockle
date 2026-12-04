import type { PositionalArguments } from './argument';
import { Argument, PositionalPathArguments } from './argument';
import type { IBaseTabCompleteContext } from './context';
import { GeneralError } from './error_exit_code';
import type { IOutput } from './io';
import { Table } from './layout';
import type { ITabCompleteResult } from './tab_complete';
import { PathType } from './tab_complete';

/**
 * Arguments for a command, used by builtin, external and javascript commands.
 */
export abstract class CommandArguments {
  /**
   * Whether any subcommand is set.
   */
  get isSubcommandSet(): boolean {
    return Object.values(this.subcommands ?? {}).some(sub => sub.isSet);
  }

  parse(args: string[]): this {
    // Use copy of args to avoid modifying caller's args.
    this._parseToRun(args.slice());
    return this;
  }

  async tabComplete(context: IBaseTabCompleteContext): Promise<ITabCompleteResult> {
    // Use copy of args to avoid modifying caller's args.
    const contextWithArgsCopy = {
      ...context,
      args: context.args.slice()
    };

    const result = await this._parseToTabComplete(contextWithArgsCopy);
    if (result.possibles) {
      result.possibles = result.possibles.filter(name => name.startsWith(context.args.at(-1)!));
    }
    return result;
  }

  writeHelp(output: IOutput): void {
    for (const line of this._help()) {
      output.write(`${line}\n`);
    }
  }

  private _findByLongName(longName: string): Argument {
    const longNameArguments = this._longNameArguments;
    if (longName in longNameArguments) {
      return longNameArguments[longName];
    } else {
      // Need better error reporting
      throw new GeneralError(`No such longName argument '${longName}'`);
    }
  }

  private _findByShortName(shortName: string): Argument {
    const shortNameArguments = this._shortNameArguments;
    if (shortName in shortNameArguments) {
      return shortNameArguments[shortName];
    } else {
      // Need better error reporting
      throw new GeneralError(`No such shortName argument '${shortName}'`);
    }
  }

  private *_help(): Generator<string> {
    // Emit description first if present.
    if (this.description) {
      yield this.description;
    }

    // Dynamically create help text from arguments.
    const optionsTable = new Table({ spacerSize: 3 });
    for (const arg of this._namedArguments) {
      const { longName, shortName } = arg;
      let names = shortName ? `-${shortName}` : '  ';
      if (longName) {
        names += (shortName ? ', ' : '  ') + `--${longName}`;
      }
      optionsTable.addRow([names + arg.valueHelp, arg.description]);
    }
    if (optionsTable.rowCount > 0) {
      yield '';
      yield 'options:';
      yield* optionsTable.lines('    ');
    }

    if (this.subcommands !== undefined) {
      const table = new Table({ spacerSize: 3 });
      for (const sub of Object.values(this.subcommands)) {
        table.addRow([sub.name, sub.description]);
      }
      if (table.rowCount > 0) {
        yield '';
        yield 'subcommands:';
        yield* table.lines('    ');
      }
    }
  }

  private get _longNameArguments(): { [longName: string]: Argument } {
    const args = this._namedArguments.filter(arg => arg.longName.length > 0);
    return Object.fromEntries(args.map(arg => [arg.longName, arg]));
  }

  /**
   * Arguments that have a short and/or long name, i.e. not positional arguments.
   */
  protected get _namedArguments(): Argument[] {
    return Object.values(this).filter(
      arg => arg instanceof Argument && (arg.longName.length > 0 || arg.shortName.length > 0)
    );
  }

  /**
   * Parse a named argument such as `-a`, `-abc` or `--name`, optionally with a value such as
   * `-a=value` or `--name=value`, and return those args not consumed.
   */
  private _parseNamedArgument(arg: string, args: string[]): string[] {
    const index = arg.indexOf('=');
    const names = index < 0 ? arg : arg.slice(0, index);
    const value = index < 0 ? undefined : arg.slice(index + 1);

    if (names.startsWith('--')) {
      return this._findByLongName(names.slice(2)).parse(names, args, value);
    }

    // One or more shortName arguments, only the last of which can take a value.
    const shortNames = names.slice(1).split('');
    for (const [i, shortName] of shortNames.entries()) {
      const argument = this._findByShortName(shortName);
      if (i < shortNames.length - 1) {
        argument.parse(`-${shortName}`, []);
      } else {
        args = argument.parse(`-${shortName}`, args, value);
      }
    }
    return args;
  }

  /**
   * Parse arguments to run a command.
   */
  private _parseToRun(args: string[]): void {
    const { positional } = this;
    let inPositional = false;

    const subcommands = this.subcommands ?? {};
    let firstArg = true;

    while (args.length > 0) {
      const arg = args.shift()!;

      if (firstArg && arg in subcommands) {
        const subcommand = subcommands[arg];
        subcommand.set();
        subcommand.parse(args);
        break;
      } else if (arg.startsWith('-') && arg.length > 1) {
        if (inPositional) {
          throw new GeneralError('Cannot have named argument after positional arguments');
        }
        args = this._parseNamedArgument(arg, args);
      } else if (positional !== undefined) {
        inPositional = true;
        args = positional.parse(arg, args);
      } else {
        throw new GeneralError(`Unrecognised argument: '${arg}'`);
      }

      firstArg = false;
    }

    if (positional !== undefined) {
      // `positional` should handle its own validation here.
      const { min, max } = positional.options;
      if (min !== undefined && positional.length < min) {
        throw new GeneralError('Insufficient positional arguments');
      }
      if (max !== undefined && positional.length > max) {
        throw new GeneralError('Too many positional arguments');
      }
    }
  }

  /**
   * Parse arguments to tab complete the final one.
   */
  private async _parseToTabComplete(context: IBaseTabCompleteContext): Promise<ITabCompleteResult> {
    let { args } = context;
    const { positional } = this;
    const subcommands = this.subcommands ?? {};
    let firstArg = true;

    while (args.length > 0) {
      const arg = args.shift()!;
      const lastArg = args.length === 0;

      if (firstArg && subcommands) {
        if (lastArg) {
          const possibles = Object.keys(subcommands).filter(name => name.startsWith(arg));
          if (possibles.length > 0) {
            return { possibles };
          }
        }

        if (arg in subcommands) {
          // Exact match, parse it.
          const subcommand = subcommands[arg];
          subcommand.set();
          return await subcommand.tabComplete(context);
        }
      }

      if (arg.startsWith('-')) {
        if (lastArg) {
          const longNamePossibles = Object.keys(this._longNameArguments).map(x => '--' + x);
          if (arg.startsWith('--')) {
            return { possibles: longNamePossibles };
          } else if (arg.length > 2) {
            return {};
          } else {
            const shortNamePossibles = Object.keys(this._shortNameArguments).map(x => '-' + x);
            return { possibles: shortNamePossibles.concat(longNamePossibles) };
          }
        } else {
          // Usual parsing of short or long name argument.
          args = this._parseNamedArgument(arg, args);
        }
      } else if (positional !== undefined) {
        // Jump straight to last argument as the preceding ones are independent of it.
        if (positional instanceof PositionalPathArguments) {
          return { pathType: positional.options.pathType ?? PathType.Any };
        } else {
          const tabCompleteCallback = positional.options.tabComplete;
          if (tabCompleteCallback !== undefined) {
            return await tabCompleteCallback({ ...context, args: [arg, ...args] });
          }
        }
      }

      firstArg = false;
    }

    return {};
  }

  private get _shortNameArguments(): { [shortName: string]: Argument } {
    const args = this._namedArguments.filter(arg => arg.shortName.length > 0);
    return Object.fromEntries(args.map(arg => [arg.shortName, arg]));
  }

  positional?: PositionalArguments;
  subcommands?: Record<string, SubcommandArguments>;
  description?: string;
}

/**
 * Arguments for a subcommand, used by builtin, external and javascript commands.
 */
export class SubcommandArguments extends CommandArguments {
  constructor(
    readonly name: string,
    readonly description: string
  ) {
    super();
  }

  /**
   * Arguments of the parent command that are also accepted by this subcommand and all of its own
   * subcommands, and appear in their help.
   */
  fallthrough(...args: Argument[]): this {
    this._fallthrough.push(...args.filter(arg => !this._fallthrough.includes(arg)));
    for (const subcommand of Object.values(this.subcommands ?? {})) {
      subcommand.fallthrough(...args);
    }
    return this;
  }

  get isSet(): boolean {
    return this._isSet;
  }

  set() {
    this._isSet = true;
  }

  protected override get _namedArguments(): Argument[] {
    // A fallthrough argument is hidden by an own argument that uses either of its names.
    const own = super._namedArguments;
    const fallthrough = this._fallthrough.filter(
      arg =>
        !own.some(
          ownArg =>
            (arg.longName.length > 0 && arg.longName === ownArg.longName) ||
            (arg.shortName.length > 0 && arg.shortName === ownArg.shortName)
        )
    );
    return [...fallthrough, ...own];
  }

  private _fallthrough: Argument[] = [];
  private _isSet = false;
}
