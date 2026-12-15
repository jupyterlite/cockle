import { CommandModule } from './command_module';
import type { IFileSystem } from '../../file_system';
import type { IJavaScriptModule } from '../../types/javascript_module';
import type { IWebAssemblyModule } from '../../types/wasm_module';
import { CommandModuleLoader } from '../command_module_loader';

/**
 * A command module that is a `.js` file in the file system rather than in a CommandPackage. It is a
 * WebAssembly module if there is a `.wasm` file of the same name in the same directory, in which
 * case it may have other files such as a `.data` file there too, otherwise it is a JavaScript
 * module. The files are loaded every time the command is run, there is no caching.
 * Must be run in a WebWorker.
 */
export class FileCommandModule extends CommandModule {
  constructor(
    readonly path: string,
    readonly fileSystem: IFileSystem
  ) {
    // Path without its extension, if it has one.
    const extension: string = fileSystem.PATH.splitPath(path)[3];
    const basePath = path.slice(0, path.length - extension.length);
    super(path, [], '', fileSystem.FS.analyzePath(basePath + '.wasm').exists);
    this._basePath = basePath;
  }

  async load(): Promise<IJavaScriptModule | IWebAssemblyModule | undefined> {
    let url: string | undefined;
    try {
      const source = this.fileSystem.FS.readFile(this.path, { encoding: 'utf8' });
      url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
      return CommandModuleLoader.importModule(url);
    } catch {
      return undefined;
    } finally {
      if (url !== undefined) {
        URL.revokeObjectURL(url);
      }
    }
  }

  /**
   * A file that the module asks for, such as its `.wasm` or `.data` file, is the file with the same
   * name as the `.js` file but the extension asked for, regardless of the name that the module asks
   * for.
   */
  locateFile(path: string): string {
    const extension: string = this.fileSystem.PATH.splitPath(path)[3];
    // Throws if there is no such file, as a module may otherwise wait forever for a file that
    // cannot be fetched.
    const content = this.fileSystem.FS.readFile(this._basePath + extension);
    const type = extension === '.wasm' ? 'application/wasm' : 'application/octet-stream';
    const url = URL.createObjectURL(new Blob([content], { type }));
    this._urls.push(url);
    return url;
  }

  release(): void {
    this._urls.forEach(url => URL.revokeObjectURL(url));
    this._urls = [];
  }

  private _basePath: string;
  private _urls: string[] = [];
}
