import { BuiltinCommand } from './builtin_command';
import { BooleanArgument, PositionalArguments } from '../argument';
import { CommandArguments, SubcommandArguments } from '../arguments';
import { CommandType } from '../commands/command_type';
import type { IRunContext, ITabCompleteContext } from '../context';
import { GeneralError } from '../error_exit_code';
import { ExitCode } from '../exit_code';
import { BorderTable, Table } from '../layout';
import type { ITabCompleteResult } from '../tab_complete';
import { COCKLE_VERSION } from '../version';

class CommandSubcommand extends SubcommandArguments {
  builtin = new BooleanArgument('b', 'builtin', 'display only builtin commands');
  external = new BooleanArgument('e', 'external', 'display only external commands');
  javascript = new BooleanArgument('j', 'javascript', 'display only javascript commands');
  wasm = new BooleanArgument('w', 'wasm', 'display only wasm commands');
  positional = new PositionalArguments({
    tabComplete: async (context: ITabCompleteContext) => ({
      possibles: context.commandRegistry.match(
        context.args.at(-1) || '',
        optionsToCommandType(this)
      )
    })
  });
}

class ModuleSubcommand extends SubcommandArguments {
  positional = new PositionalArguments({
    tabComplete: async (context: ITabCompleteContext) => ({
      possibles: context.commandRegistry.allModules().map(module => module.name)
    })
  });
}

class PackageSubcommand extends SubcommandArguments {
  positional = new PositionalArguments({
    tabComplete: async (context: ITabCompleteContext) => ({
      possibles: [...context.commandRegistry.commandPackageMap.keys()]
    })
  });
}

class StdinSubcommand extends SubcommandArguments {
  positional = new PositionalArguments({
    max: 1,
    tabComplete: async (context: ITabCompleteContext) => ({
      possibles: context.stdinContext.shortNames
    })
  });
}

class CockleConfigArguments extends CommandArguments {
  description =
    'Inspect and optionally modify Cockle configuration. Without arguments prints all sections. Use subcommands to target specific areas.';
  version = new BooleanArgument('v', 'version', 'show cockle version');
  worker = new BooleanArgument('w', 'worker', 'show web worker type');
  help = new BooleanArgument('h', 'help', 'display this help and exit');
  simple = new BooleanArgument('s', 'simple', 'simple output');
  subcommands = {
    command: new CommandSubcommand(
      'command',
      'Show information about one or more commands.'
    ).fallthrough(this.help, this.simple),
    module: new ModuleSubcommand(
      'module',
      'Show information about one or more modules.'
    ).fallthrough(this.help, this.simple),
    package: new PackageSubcommand(
      'package',
      'Show information about one or more packages.'
    ).fallthrough(this.help, this.simple),
    stdin: new StdinSubcommand(
      'stdin',
      'Configure or show synchronous stdin settings.'
    ).fallthrough(this.help, this.simple)
  };
}

export class CockleConfigCommand extends BuiltinCommand {
  get name(): string {
    return 'cockle-config';
  }

  async tabComplete(context: ITabCompleteContext): Promise<ITabCompleteResult> {
    return await new CockleConfigArguments().tabComplete(context);
  }

  protected async _run(context: IRunContext): Promise<number> {
    const { environment, stdout } = context;
    const args = new CockleConfigArguments().parse(context.args);
    const { subcommands } = args;

    if (args.help.isSet) {
      const subcommand = Object.values(subcommands).find(sub => sub.isSet);
      (subcommand ?? args).writeHelp(stdout);
      return ExitCode.SUCCESS;
    }

    const colorByColumn =
      stdout.isTerminal() && environment.color ? BorderTable.defaultColorByColumn() : undefined;
    const showAll = !args.version.isSet && !args.worker.isSet && !args.isSubcommandSet;
    const simple = args.simple.isSet;

    // In simple output a table is separated from any preceding output by a blank line.
    let hasOutput = false;
    const startTable = () => {
      if (simple && hasOutput) {
        stdout.write('\n');
      }
      hasOutput = true;
    };

    if (showAll || args.version.isSet) {
      this._writeVersion(context);
      hasOutput = true;
    }
    if (showAll || subcommands.stdin.isSet) {
      startTable();
      this._writeOrSetSyncStdinConfig(
        context,
        simple,
        colorByColumn,
        subcommands.stdin.positional.strings.at(0)
      );
    }
    if (showAll || subcommands.package.isSet) {
      startTable();
      this._writePackageConfig(
        context,
        simple,
        colorByColumn,
        subcommands.package.positional.strings
      );
    }
    if (showAll || subcommands.module.isSet) {
      startTable();
      this._writeModuleConfig(
        context,
        simple,
        colorByColumn,
        subcommands.module.positional.strings
      );
    }
    if (subcommands.command.isSet) {
      const { command } = subcommands;
      startTable();
      this._writeCommandConfig(context, simple, colorByColumn, command);
    }
    if (args.worker.isSet) {
      this._writeWorker(context);
    }

    return ExitCode.SUCCESS;
  }

  /**
   * Return the text of the cached column. Builtin and external commands are not loaded from
   * modules that can be cached.
   */
  private _cached(
    context: IRunContext,
    commandType: CommandType,
    packageName: string,
    moduleName: string
  ): string {
    if ((commandType & (CommandType.Builtin | CommandType.External)) > 0) {
      return 'n/a';
    }
    return context.commandModuleCache.has(packageName, moduleName) ? 'yes' : '';
  }

  private _writeCommandConfig(
    context: IRunContext,
    simple: boolean,
    colorByColumn: Map<number, string> | undefined,
    subcommand: CommandSubcommand
  ) {
    const { commandRegistry, stdout } = context;
    const names = subcommand.positional.strings;

    let commandNames = commandRegistry.commandNames(optionsToCommandType(subcommand));
    if (names.length > 0) {
      const missing = names.filter(name => !commandNames.includes(name));
      if (missing.length > 0) {
        throw new GeneralError(`Unknown command(s): ${missing.sort().join(' ')}`);
      }
      commandNames = names.sort();
    }

    const options = { colorByColumn, sortByColumn: [0] };
    const table = simple ? new Table(options) : new BorderTable(options);
    table.addHeaderRow(['command', 'module', 'package', 'cached']);
    for (const name of commandNames) {
      const runner = commandRegistry.get(name);
      if (runner === null) {
        // Should never happen.
        throw new GeneralError(`Unknown command '${name}'`);
      }
      const { commandType, moduleName, packageName } = runner;
      table.addRow([
        name,
        moduleName,
        packageName,
        this._cached(context, commandType, packageName, moduleName)
      ]);
    }
    table.write(stdout);
  }

  private _writeModuleConfig(
    context: IRunContext,
    simple: boolean,
    colorByColumn: Map<number, string> | undefined,
    names: string[]
  ) {
    const { commandRegistry, stdout } = context;

    let modules = commandRegistry.allModules();
    const moduleNames = modules.map(module => module.name);
    if (names.length > 0) {
      const missing = names.filter(name => !moduleNames.includes(name));
      if (missing.length > 0) {
        throw new GeneralError(`Unknown module(s): ${missing.sort().join(' ')}`);
      }
      modules = modules.filter(module => names.includes(module.name));
    }

    const options = { colorByColumn, sortByColumn: [0, 1] };
    const table = simple ? new Table(options) : new BorderTable(options);
    table.addHeaderRow(['module', 'package', 'cached']);
    for (const { name, packageName, runner } of modules) {
      table.addRow([
        name,
        packageName,
        this._cached(context, runner.commandType, packageName, name)
      ]);
    }
    table.write(stdout);
  }

  private _writeOrSetSyncStdinConfig(
    context: IRunContext,
    simple: boolean,
    colorByColumn: Map<number, string> | undefined,
    name: string | undefined
  ) {
    const { stdinContext, stdout } = context;

    if (name !== undefined) {
      stdinContext.setEnabled(name);
    }

    const options = { colorByColumn };
    const table = simple ? new Table(options) : new BorderTable(options);
    table.addHeaderRow(['synchronous stdin', 'short name', 'available', 'enabled']);
    const { enabled, shortNames } = stdinContext;
    for (const shortName of shortNames) {
      table.addRow([
        stdinContext.longName(shortName),
        shortName,
        stdinContext.available(shortName) ? 'yes' : '',
        enabled === shortName ? 'yes' : ''
      ]);
    }
    table.write(stdout);
  }

  private _writePackageConfig(
    context: IRunContext,
    simple: boolean,
    colorByColumn: Map<number, string> | undefined,
    names: string[]
  ) {
    const { commandRegistry, stdout } = context;

    let packageNames = [...commandRegistry.commandPackageMap.keys()];
    if (names.length > 0) {
      const missing = names.filter(name => !packageNames.includes(name));
      if (missing.length > 0) {
        throw new GeneralError(`Unknown package(s): ${missing.sort().join(' ')}`);
      }
      packageNames = names.sort();
    }

    const options = { colorByColumn, sortByColumn: [0] };
    const table = simple ? new Table(options) : new BorderTable(options);
    table.addHeaderRow(['package', 'type', 'version', 'build string', 'source']);
    for (const name of packageNames) {
      const pkg = commandRegistry.commandPackageMap.get(name)!;
      table.addRow([
        pkg.name,
        pkg.wasm ? 'wasm' : 'js',
        pkg.version,
        pkg.build_string,
        pkg.channel
      ]);
    }
    table.write(stdout);
  }

  private _writeVersion(context: IRunContext) {
    const { stdout } = context;
    stdout.write(`cockle ${COCKLE_VERSION}\n`);
  }

  private _writeWorker(context: IRunContext) {
    const { stdout, workerType } = context;
    stdout.write(`${workerType} worker\n`);
  }
}

function optionsToCommandType(subcommand: CommandSubcommand): CommandType {
  let commandType = CommandType.None;
  if (subcommand.builtin.isSet) {
    commandType |= CommandType.Builtin;
  }
  if (subcommand.external.isSet) {
    commandType |= CommandType.External;
  }
  if (subcommand.javascript.isSet) {
    commandType |= CommandType.JavaScript;
  }
  if (subcommand.wasm.isSet) {
    commandType |= CommandType.Wasm;
  }
  if (commandType === CommandType.None) {
    // If no command type specified, want then all.
    commandType = CommandType.All;
  }
  return commandType;
}
