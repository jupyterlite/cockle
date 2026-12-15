import type { IObservableDisposable } from '@lumino/disposable';
import type { ISignal } from '@lumino/signaling';
import type { IHandleStdin, IStdinReply, IStdinRequest } from './buffered_io';
import type { IOutputCallback, IQueryParamsCallback, ISize } from './callback';
import type { IExternalRunContext, IExternalTabCompleteContext } from './context';
import type { ITabCompleteResult } from './tab_complete';

/**
 * Run an external command from the Shell.
 */
export interface IExternalCommand {
  (context: IExternalRunContext): Promise<number>;
}

/**
 * Tab complete an external command from the Shell.
 */
export interface IExternalTabComplete {
  (context: IExternalTabCompleteContext): Promise<IExternalTabCompleteResult>;
}

export interface IExternalTabCompleteResult extends ITabCompleteResult {}

export namespace IExternalCommand {
  export interface IOptions {
    name: string;
    command: IExternalCommand;
    tabComplete?: IExternalTabComplete;
  }
}

export namespace IJavaScriptCommand {
  export interface IOptions {
    /**
     * Name of the command.
     */
    name: string;

    /**
     * Absolute URL of the JavaScript command module, in the same format as the JavaScript
     * modules of a cockle-config package. It is loaded in the web worker when first run.
     */
    url: string;
  }
}

export interface IShell extends IObservableDisposable {
  /**
   * Signal emitted each time the state of a command changes: 'loading' before the command is
   * loaded, 'running' just before it starts to run, and 'finished' when it has finished.
   * Each command in a pipeline emits its own signals, identified by a unique `commandId`.
   */
  readonly commandStateChanged: ISignal<this, IShell.ICommandStateChangedArgs>;

  /**
   * Return exit code of last command run.
   */
  exitCode(): Promise<number>;

  /**
   * Input characters from a terminal to the shell.
   */
  input(char: string): Promise<void>;

  /**
   * Return promise that resolves when the shell is ready to accept input.
   */
  ready: Promise<void>;

  /**
   * Set the size of the shell.
   * The `ISize` overload is the recommended approach; the separate `rows` and `columns` overload is
   * for backward compatibility and should be considered deprecated.
   *
   * If a WebAssembly command is running, the returned promise does not resolve until that command
   * has finished, as the web worker is blocked. The command is notified of the new size via a
   * SIGWINCH beforehand, so callers should not wait for this promise whilst a command may be
   * running.
   */
  setSize(size: ISize): Promise<void>;
  setSize(rows: number, columns: number): Promise<void>;

  /**
   * String identifier for the shell, must be unique within a browser tab.
   */
  shellId: string;

  /**
   * Return the size (rows, columns) of the shell, as set by previous `setSize` call.
   */
  size: ISize;

  /**
   * Start the shell, so that it is ready to accept input.
   */
  start(): Promise<void>;

  /**
   * Call just after theme change so the shell knows whether it is using dark or light mode.
   * If the dark/light mode is not specified then the shell will ask the terminal what the
   * background color is to determine it.
   */
  themeChange(isDark?: boolean): void;
}

export namespace IShell {
  export interface IOptions {
    /**
     * Optional string identifier. If specified must be unique within a browser tab.
     */
    shellId?: string;

    /**
     * Whether to enable color in the shell, along with various interactive terminal features.
     * If not specified, defaults to `true`.
     */
    color?: boolean;

    /**
     * Optional mount point of shared filesystem drive.
     */
    mountpoint?: string;

    /**
     * Optional current working directory.
     */
    cwd?: string;

    /**
     * Optional user name to use instead of the default 'web_user'.
     */
    user?: string;

    /**
     * Base URL used for stdin and DriveFS requests via ServiceWorker.
     */
    baseUrl: string;

    /**
     * Base URL used for fetching WebAssembly and JavaScript command files, and
     * `cockle-config.json`.
     */
    wasmBaseUrl: string;

    /**
     * Optional callback to return the query parameters to append to the URL when cockle fetches a
     * file at runtime such as a WebAssembly or JavaScript command package, or `cockle-config.json`.
     * The callback is only called for `.js` and `.json` files. Separate fetches for `.wasm` and
     * `.data` files that are autoloaded for WebAssembly command packages do not use query
     * parameters.
     */
    wasmUrlQueryParams?: IQueryParamsCallback;

    /**
     * Unique string used to identify shell in Service Worker stdin and drive requests.
     */
    browsingContextId?: string;

    /**
     * Optional shell manager to register this shell with.
     * Required for stdin to work via Service Worker.
     */
    shellManager?: IShellManager;

    /**
     * Aliases to set in shell at startup.
     */
    aliases?: Record<string, string>;

    /**
     * Environment variables to set in shell at startup.
     */
    environment?: Record<string, string | undefined>;

    /**
     * External commands to register in shell at startup.
     */
    externalCommands?: IExternalCommand.IOptions[];

    /**
     * JavaScript commands to register in shell at startup, that run in the web worker.
     */
    javaScriptCommands?: IJavaScriptCommand.IOptions[];

    /**
     * Initial directories to create in file system, used for testing purposes.
     */
    initialDirectories?: string[];

    /**
     * Initial files to create in file system, used for testing purposes.
     */
    initialFiles?: IShell.IFiles;

    /**
     * Callback to handle output from the shell, for display in a terminal for example.
     */
    outputCallback: IOutputCallback;
  }

  export type IFiles = Record<string, string | Uint8Array>;

  export type CommandState = 'loading' | 'running' | 'finished';

  export interface ICommandStateChangedArgs {
    /**
     * Unique ID for this command in this shell.
     */
    commandId: number;

    /**
     * Command state.
     */
    state: CommandState;

    /**
     * Name of command, only set if state is 'loading'.
     * This is the real name of the command, after aliases have been resolved, and hence may be
     * different from the called name.
     */
    name?: string;

    /**
     * Arguments passed to command, only set if state is 'loading'.
     * These may be different from the arguments used to invoke the command as they might be
     * altered by aliases and/or variable substitution.
     */
    args?: string[];

    /**
     * Exit code of command, only set if state is 'finished'.
     */
    exitCode?: number;
  }
}

export interface IShellManager {
  handleStdin(request: IStdinRequest): Promise<IStdinReply>;
  registerShell(shellId: string, shell: IShell, handleStdin: IHandleStdin): void;
  shellIds(): string[];
}
