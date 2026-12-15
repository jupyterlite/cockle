import type { CommandPackage } from './command_package';
import { CommandType } from './command_type';
import type { CommandModule } from './module';
import type { ICommandRunner } from './runner';
import * as AllBuiltinCommands from '../builtin';
import type { ICommandStateChangedCallback } from '../callback_internal';

export class CommandRegistry {
  constructor(readonly commandStateChangedCallback: ICommandStateChangedCallback) {
    this.registerBuiltinCommands(AllBuiltinCommands);
  }

  /**
   * Return sequence of all modules ordered by module name, including those that are not in a
   * package.
   */
  allModules(): CommandModule[] {
    const modules: CommandModule[] = [...this._nonPackageModules];
    for (const pkg of this.commandPackageMap.values()) {
      modules.push(...pkg.modules);
    }
    modules.sort((a, b) => (a.name < b.name ? -1 : 1));
    return modules;
  }

  /**
   * Return sequence of command names, optionally filtered by commandType.
   */
  commandNames(commandType: CommandType = CommandType.All): string[] {
    if (commandType === CommandType.None) {
      return [];
    } else if (commandType === CommandType.All) {
      // Avoid the filter below.
      return Array.from(this._map.keys()).sort();
    } else {
      // Filter by commandType.
      return Array.from(this._map)
        .filter(([name, runner]) => (runner.commandType & commandType) > 0)
        .map(([name, runner]) => name)
        .sort();
    }
  }

  /**
   * Return the ICommandRunner for a particular named function, or null if no such name exists.
   * Note it does not load the module, that occurs when the command is run.
   */
  get(name: string): ICommandRunner | null {
    return this._map.get(name) ?? null;
  }

  match(start: string, commandType: CommandType = CommandType.All): string[] {
    return this.commandNames(commandType).filter(name => name.startsWith(start));
  }

  registerBuiltinCommands(commands: any) {
    for (const [key, cls] of Object.entries(commands)) {
      if (!key.endsWith('Command') || key.startsWith('Builtin')) {
        continue;
      }
      try {
        const obj = new (cls as any)();
        if (obj instanceof AllBuiltinCommands.BuiltinCommand) {
          this._register(obj);
        }
      } catch {
        // If there is any problem registering a command runner this way, silently fail.
      }
    }
  }

  /**
   * Register a command module that is not in a CommandPackage, replacing any such module of the
   * same name. These correspond to IShell.IOptions.externalCommands and javaScriptCommands.
   */
  registerCommandModule(module: CommandModule) {
    if (!this._validName(module.name)) {
      return;
    }
    const index = this._nonPackageModules.findIndex(existing => existing.name === module.name);
    if (index >= 0) {
      this._nonPackageModules.splice(index, 1);
    }
    this._nonPackageModules.push(module);
    this._register(module.runner);
  }

  registerCommandPackage(commandPackage: CommandPackage) {
    // Check for duplicates?????
    this.commandPackageMap.set(commandPackage.name, commandPackage);
    for (const module of commandPackage.modules) {
      this._register(module.runner);
    }
  }

  /**
   * Register a command runner under all of its names.
   */
  private _register(commandRunner: ICommandRunner) {
    for (const name of commandRunner.names()) {
      if (this._validName(name)) {
        if (this._map.has(name)) {
          console.warn(`Command ${name} is already registered and will be replaced`);
        }
        this._map.set(name, commandRunner);
      }
    }
  }

  /**
   * Return true if name is a valid command name.
   * CommandRegistry will not register a command with an invalid name and will report it via
   * console.warn. It will not raise an error as usually command registration occurs before a shell
   * is up and running.
   */
  private _validName(name: string): boolean {
    const valid = name.match(/^[\w-]+$/) !== null;
    if (!valid) {
      console.warn(`${name} is not a valid command name`);
    }
    return valid;
  }

  // Map of command name to runner.
  private _map: Map<string, ICommandRunner> = new Map();

  // CommandModules that are not in a CommandPackage.
  private _nonPackageModules: CommandModule[] = [];

  // CommandPackages indexed by package name.
  commandPackageMap: Map<string, CommandPackage> = new Map();
}
