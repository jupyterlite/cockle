import { CommandModule } from './command_module';
import type { IJavaScriptModule } from '../../types/javascript_module';
import type { CommandModuleLoader } from '../command_module_loader';

/**
 * A command module for a single JavaScript command that is registered by name and URL using
 * `IShell.IOptions.javaScriptCommands`. It is loaded from that URL the first time the command is
 * run and is then cached.
 *
 * This is not the only source of JavaScript commands: a `PackageCommandModule` or
 * `FileCommandModule` may also be JavaScript rather than WebAssembly. All of them are run by a
 * `JavascriptCommandRunner`.
 */
export class JavaScriptCommandModule extends CommandModule {
  constructor(
    readonly loader: CommandModuleLoader,
    name: string,
    readonly url: string
  ) {
    super(name, [name], '<javascript>', false);
  }

  async load(): Promise<IJavaScriptModule | undefined> {
    return await this.loader.getJavaScriptModule(this.packageName, this.name, this.url);
  }

  locateFile(path: string): string {
    // Only used by WebAssembly modules.
    throw new Error(`${this.name}: cannot locate file ${path}`);
  }
}
