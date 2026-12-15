import { CommandModule } from './command_module';
import type { ICommandRunner } from './command_runner';
import { ExternalCommandRunner } from './external_command_runner';
import type { ICallExternalCommand, ICallExternalTabComplete } from '../callback_internal';

/**
 * A command module for a single external command, which runs in the main UI thread so there is
 * nothing to load in the web worker.
 */
export class ExternalCommandModule extends CommandModule {
  constructor(
    name: string,
    readonly callExternalCommand: ICallExternalCommand,
    readonly callExternalTabComplete: ICallExternalTabComplete | undefined
  ) {
    super(name, [name], '<external>', false);
  }

  async load(): Promise<undefined> {
    // Only JavaScript and WebAssembly command runners call this.
    throw new Error('ExternalCommandModule.load should never be called');
  }

  locateFile(path: string): string {
    // Only WebAssembly command runners call this.
    throw new Error('ExternalCommandModule.locateFile should never be called');
  }

  protected createRunner(): ICommandRunner {
    return new ExternalCommandRunner(this);
  }
}
