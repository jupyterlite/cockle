import type { IQueryParamsCallback } from './callback';
import type { IShell } from './defs';
import type { IExternalTabCompleteResult } from './external_command';
import type { Termios } from './termios';

/**
 * Internal callbacks used by a shell impl/worker to call functions in the shell.
 */

/**
 * Internal caller (from ShellImpl/ShellWorker to Shell) to run external command.
 * An external command is called via ICallExternalCommand and the exit code is awaited. But within
 * cockle this is implemented as a call from the web worker to the main UI thread to start the
 * command, and a separate call in the other direction when the command exits. This is to avoid
 * awaiting the end of the command whilst potentially passing other information between the two
 * threads such as for stdin, which can be problematic for coincident (SharedArrayBuffer) web worker
 * comms.
 */
export interface IExternalCommandResult {
  exitCode: number;
  environmentChanges?: Record<string, string | undefined>;
  // Text of the error, only set if the command threw an error rather than returning an exit code.
  errorText?: string;
}

export interface ICallExternalCommand {
  (
    name: string,
    args: string[],
    environment: Record<string, string>,
    stdinIsTerminal: boolean,
    stdoutIsTerminal: boolean,
    stderrIsTerminal: boolean,
    termiosFlags: Termios.IFlags
  ): Promise<IExternalCommandResult>;
}

export interface ICallExternalCommandNoReturn {
  (
    name: string,
    args: string[],
    environment: Record<string, string>,
    stdinIsTerminal: boolean,
    stdoutIsTerminal: boolean,
    stderrIsTerminal: boolean,
    termiosFlags: Termios.IFlags
  ): void;
}

export interface ICallExternalTabComplete {
  (
    name: string,
    args: string[],
    environment: Record<string, string>
  ): Promise<IExternalTabCompleteResult>;
}

export interface ICommandStateChangedCallback {
  (args: IShell.ICommandStateChangedArgs): void;
}

/**
 * Callback for start and end of downloading a JavaScript/WebAssembly module so that frontend can
 * inform the user.
 */
export interface IDownloadModuleCallback {
  (packageName: string, moduleName: string, start: boolean): void;
}

/**
 * Enable/disable buffered stdin.
 */
export interface IEnableBufferedStdinCallback {
  (enable: boolean): Promise<void>;
}

export interface IPollCallback {
  (timeoutMs: number): boolean;
}

/**
 * Callback for worker to set IMainIO, to switch between SharedArrayBuffer and ServiceWorker.
 */
export interface ISetMainIOCallback {
  (shortName: string): void;
}

/**
 * Wait for and return a sequence of utf16 code units from stdin, if buffered stdin is enabled.
 * Return up to maxChars, or all available characters if maxChars is null.
 */
export interface IStdinCallback {
  (maxChars: number | null): number[];
}

export interface IStdinAsyncCallback {
  (maxChars: number | null): Promise<number[]>;
}

/**
 * Request to terminate the shell.
 */
export interface ITerminateCallback {
  (): void;
}

export interface IExternalInputReturnCallback {
  (text: string): void;
}

export interface IWorkerOutputOptions {
  freshLine?: boolean; // Start a new line if the cursor is not at the start of a line.
  termios?: Termios.IFlags; // New termios flags, sent whenever they change.
}

/**
 * Send output from the web worker to the main UI thread. Changes of termios flags are sent the
 * same way so that they are kept in order with the output. The options are applied before the
 * text is output.
 */
export interface IWorkerOutputCallback {
  (text: string, options?: IWorkerOutputOptions): void;
}

/**
 * Callbacks in the shell worker, to call functions in the shall.
 */
export interface IWorkerCallbacks {
  callExternalCommand: ICallExternalCommandNoReturn;
  callExternalTabComplete: ICallExternalTabComplete;
  commandStateChangedCallback: ICommandStateChangedCallback;
  downloadModuleCallback: IDownloadModuleCallback;
  enableBufferedStdinCallback: IEnableBufferedStdinCallback;
  externalInputReturn: IExternalInputReturnCallback;
  outputCallback: IWorkerOutputCallback;
  setMainIOCallback: ISetMainIOCallback;
  terminateCallback: ITerminateCallback;
  wasmUrlQueryParamsCallback?: IQueryParamsCallback;
}
