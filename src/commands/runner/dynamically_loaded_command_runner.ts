import type { ICommandRunner } from './command_runner';
import type { IRunContext } from '../../context';
import type { CommandType } from '../command_type';
import type { CommandModule } from '../module';

/**
 * Abstract base class for command runner that dynamically loads the command at runtime.
 */
export abstract class DynamicallyLoadedCommandRunner implements ICommandRunner {
  constructor(readonly module: CommandModule) {}

  abstract get commandType(): CommandType;

  get moduleName(): string {
    return this.module.moduleName;
  }

  names(): string[] {
    return this.module.names;
  }

  get packageName(): string {
    return this.module.packageName;
  }

  abstract run(context: IRunContext): Promise<number>;
}
