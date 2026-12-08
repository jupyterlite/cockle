import type { ICommandRunner } from '../commands';
import { CommandType } from '../commands/command_type';
import type { IRunContext } from '../context';
import { FindCommandError } from '../error_exit_code';

export abstract class BuiltinCommand implements ICommandRunner {
  get commandType(): CommandType {
    return CommandType.Builtin;
  }

  get moduleName(): string {
    return '<builtin>';
  }

  get packageName(): string {
    return '';
  }

  names(): string[] {
    return [this.name];
  }

  abstract get name(): string;

  async run(context: IRunContext): Promise<number> {
    const { commandId, commandRegistry, name } = context;
    if (name !== this.name) {
      // This should not happen.
      throw new FindCommandError(name);
    }
    commandRegistry.commandStateChangedCallback({ commandId, state: 'running' });
    return await this._run(context);
  }

  protected abstract _run(context: IRunContext): Promise<number>;
}
