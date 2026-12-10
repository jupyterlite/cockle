import { BufferedOutput } from './buffered_output';
import type { IFileSystem } from '../file_system';
import { checkFilePath } from '../file_system';

export class FileOutput extends BufferedOutput {
  constructor(
    readonly fileSystem: IFileSystem,
    readonly path: string,
    readonly append: boolean
  ) {
    super();
    checkFilePath(fileSystem, path, true);
  }

  override flush(): void {
    if (this._flushed && this.data.length === 0) {
      return;
    }
    const { FS } = this.fileSystem;
    let content = this.allContent;

    if (this.append || this._flushed) {
      try {
        const prevContent = FS.readFile(this.path, { encoding: 'utf8' });
        content = prevContent + content;
      } catch (e) {
        // If file does not exist, fallback to write (non-append) behaviour.
      }
    }

    FS.writeFile(this.path, content, { mode: 0o664 });
    this.clear();
    this._flushed = true;
  }

  private _flushed = false;
}
