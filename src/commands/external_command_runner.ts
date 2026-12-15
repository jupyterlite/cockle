import type { ICommandRunner } from './command_runner';
import { CommandType } from './command_type';
import type { ExternalCommandModule } from './external_command_module';
import type { IRunContext, ITabCompleteContext } from '../context';
import { FindCommandError, RunCommandError } from '../error_exit_code';
import type { ITabCompleteResult } from '../tab_complete';

export class ExternalCommandRunner implements ICommandRunner {
  constructor(readonly module: ExternalCommandModule) {}

  get commandType(): CommandType {
    return CommandType.External;
  }

  get moduleName(): string {
    return this.module.moduleName;
  }

  names(): string[] {
    return this.module.names;
  }

  get packageName(): string {
    return this.module.packageName;
  }

  async run(context: IRunContext): Promise<number> {
    const { args, commandId, environment, name, stdin, stdout, stderr } = context;

    if (name !== this.module.name) {
      // This should not happen.
      throw new FindCommandError(name);
    }

    context.commandRegistry.commandStateChangedCallback({ commandId, state: 'running' });

    const { exitCode, environmentChanges, errorText } = await this.module.callExternalCommand(
      name,
      args,
      Object.fromEntries(environment),
      stdin.isTerminal(),
      stdout.isTerminal(),
      stderr.isTerminal(),
      context.termios.get()
    );

    if (errorText !== undefined) {
      // Same behaviour as a JavaScript command that throws an error.
      throw new RunCommandError(name, errorText);
    }

    if (environmentChanges !== undefined) {
      Object.entries(environmentChanges).forEach(([envName, envValue]) => {
        if (envValue === undefined) {
          environment.delete(envName);
        } else {
          environment.set(envName, envValue);
        }
      });
    }
    return exitCode;
  }

  async tabComplete(context: ITabCompleteContext): Promise<ITabCompleteResult> {
    const { callExternalTabComplete } = this.module;
    if (callExternalTabComplete !== undefined) {
      const { name, args, environment } = context;
      return await callExternalTabComplete(name, args, Object.fromEntries(environment));
    }

    return {};
  }
}
