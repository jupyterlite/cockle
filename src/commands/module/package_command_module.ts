import { CommandModule } from './command_module';
import type { IJavaScriptModule } from '../../types/javascript_module';
import type { IWebAssemblyModule } from '../../types/wasm_module';
import { joinURL } from '../../utils';
import type { CommandModuleLoader } from '../command_module_loader';

/**
 * A command module of a CommandPackage, that is loaded from a URL and then cached.
 */
export class PackageCommandModule extends CommandModule {
  constructor(
    readonly loader: CommandModuleLoader,
    name: string,
    commands: string[],
    packageName: string,
    wasm: boolean
  ) {
    super(name, commands, packageName, wasm);
  }

  async load(): Promise<IJavaScriptModule | IWebAssemblyModule | undefined> {
    return this.wasm
      ? await this.loader.getWasmModule(this.packageName, this.name)
      : await this.loader.getJavaScriptModule(this.packageName, this.name);
  }

  locateFile(path: string): string {
    return joinURL(this.loader.wasmBaseUrl, this.packageName + '/' + path);
  }
}
