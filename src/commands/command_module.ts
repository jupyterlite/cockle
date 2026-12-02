import type { DynamicallyLoadedCommandRunner } from './dynamically_loaded_command_runner';
import { JavascriptCommandRunner } from './javascript_command_runner';
import { WasmCommandRunner } from './wasm_command_runner';
import type { IJavaScriptModule } from '../types/javascript_module';
import type { IWebAssemblyModule } from '../types/wasm_module';

/**
 * A dynamically-loaded command module. This corresponds to a moduleName.js file which may contain
 * pure JavaScript code or may be backed by a moduleName.wasm file containing WebAssembly.
 * Contains zero or more string command names.
 *
 * Derived classes determine where the module is loaded from. How it is run is determined by its
 * runner.
 */
export abstract class CommandModule {
  constructor(
    readonly name: string,
    private readonly commands: string[],
    readonly packageName: string,
    readonly wasm: boolean
  ) {}

  /**
   * Load the module.
   * If loading fails return undefined, and caller is responsible for reporting this to the user if
   * appropriate.
   */
  abstract load(): Promise<IJavaScriptModule | IWebAssemblyModule | undefined>;

  /**
   * Return the URL of a file used by a WebAssembly module, such as its `.wasm` file. Throws if
   * there is no such file.
   */
  abstract locateFile(path: string): string;

  get moduleName(): string {
    return this.name;
  }

  get names(): string[] {
    return this.commands;
  }

  /**
   * Release any resources used by `locateFile`, called after a WebAssembly module has run.
   */
  release(): void {}

  get runner(): DynamicallyLoadedCommandRunner {
    if (this._runner === undefined) {
      this._runner = this.wasm ? new WasmCommandRunner(this) : new JavascriptCommandRunner(this);
    }
    return this._runner;
  }

  private _runner?: DynamicallyLoadedCommandRunner;
}
