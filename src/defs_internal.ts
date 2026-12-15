import type { Remote } from 'comlink';
import type { IWorkerIO } from './buffered_io';
import type { IInitDriveFSCallback, IQueryParamsCallback, ISize } from './callback';
import type {
  ICallExternalCommandNoReturn,
  ICallExternalTabComplete,
  ICommandStateChangedCallback,
  IDownloadModuleCallback,
  IEnableBufferedStdinCallback,
  IExternalCommandResult,
  IExternalInputReturnCallback,
  ISetMainIOCallback,
  ITerminateCallback,
  IWorkerOutputCallback
} from './callback_internal';
import type { IStdinContext } from './context';
import type { IJavaScriptCommand, IShell } from './defs';
import type { Termios } from './termios';

/**
 * Representation of external commmand in the web worker, real external commands exists in the
 * main UI thread.
 */
export interface IExternalCommandConfig {
  name: string;
  hasTabComplete: boolean;
}

interface IOptionsCommon {
  shellId: string;
  color: boolean;
  mountpoint?: string;
  cwd?: string;
  user?: string;
  baseUrl: string;
  wasmBaseUrl: string;
  browsingContextId?: string;
  aliases: Record<string, string>;
  environment: Record<string, string | undefined>;
  externalCommandConfigs: IExternalCommandConfig[];
  javaScriptCommands: IJavaScriptCommand.IOptions[];
  workerType: WorkerType;

  // Initial directories and files to create, for testing purposes.
  initialDirectories?: string[];
  initialFiles?: IShell.IFiles;
}

// Common means common to both ShellWorker and ShellImpl.
interface IShellCommon {
  exitCode(): number;
  exitExternalCommand(result: IExternalCommandResult): void;
  externalOutput(text: string, isStderr: boolean): void;
  input(char: string): Promise<void>;
  setSize(size: ISize): void;
  start(): Promise<void>;
  themeChange(isDark?: boolean): Promise<void>;
}

export interface IShellWorker extends IShellCommon {
  externalInput(maxChars: number | null): void;
  externalSetTermios(flags: Termios.IFlags): void;

  // Handle any lazy initialization activities.
  initialize(options: IShellWorker.IOptions): void;

  registerCallbacks(
    callExternalCommand: ICallExternalCommandNoReturn,
    callExternalTabComplete: ICallExternalTabComplete,
    commandStateChangedCallback: ICommandStateChangedCallback,
    downloadModuleCallback: IDownloadModuleCallback,
    enableBufferedStdinCallback: IEnableBufferedStdinCallback,
    externalInputReturn: IExternalInputReturnCallback,
    outputCallback: IWorkerOutputCallback | undefined,
    setMainIOCallback: ISetMainIOCallback,
    terminateCallback: ITerminateCallback,
    wasmUrlQueryParamsCallback?: IQueryParamsCallback
  ): void;
}

export interface IShellImpl extends IShellCommon {
  externalInput(maxChars: number | null): Promise<string>;
  initialize(): Promise<void>;
}

export namespace IShellWorker {
  export interface IOptions extends IOptionsCommon {
    sharedArrayBuffer?: SharedArrayBuffer; // If set, supports bufferedIO via SharedArrayBuffer
    supportsServiceWorker: boolean;
  }
}

export type IRemoteShell = Remote<IShellWorker>;

export namespace IShellImpl {
  export interface IOptions extends IOptionsCommon {
    callExternalCommand: ICallExternalCommandNoReturn;
    callExternalTabComplete: ICallExternalTabComplete;
    commandStateChangedCallback: ICommandStateChangedCallback;
    downloadModuleCallback: IDownloadModuleCallback;
    enableBufferedStdinCallback: IEnableBufferedStdinCallback;
    initDriveFSCallback: IInitDriveFSCallback;
    stdinContext: IStdinContext;
    terminateCallback: ITerminateCallback;
    termios: Termios.Termios;
    wasmUrlQueryParamsCallback?: IQueryParamsCallback;
    workerIO: IWorkerIO;
  }
}

export type WorkerType = 'coincident' | 'comlink';
