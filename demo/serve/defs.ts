import type { IShell, IShellManager } from '@jupyterlite/cockle';

export namespace IDemo {
  export interface IOptions {
    baseUrl: string;
    browsingContextId: string;
    fsFiles: IShell.IFiles;
    shellManager: IShellManager;
    targetDiv: HTMLElement;
    useLocalCorsProxy: boolean;
  }
}
