import type { IServices } from './services';
import type { IBaseTabCompleteContext } from './tab_complete';
import type { ISizeCallback } from '../callback';
import type { Environment } from '../environment';
import type { IFileSystem } from '../file_system';
import type { IJavaScriptInput, IOutput } from '../io';
import type { IPosixSignalCallback, PosixSignal } from '../posix_signal';
import type { Termios } from '../termios';

/**
 * Minimal context used to run imported JavaScript commands.
 */
export interface IJavaScriptRunContext {
  name: string;
  args: string[];
  fileSystem: IFileSystem;
  environment: Environment;

  /**
   * Register a callback to be notified of a POSIX signal such as SIGWINCH, replacing any callback
   * previously registered for that signal, or pass undefined to unregister. Returns the previously
   * registered callback, if any. The callback must not read from stdin.
   */
  onPosixSignal(
    signal: PosixSignal,
    callback: IPosixSignalCallback | undefined
  ): IPosixSignalCallback | undefined;

  /**
   * Services provided by cockle at runtime, such as a pager. Use these rather than importing and
   * bundling them, so that the command uses the implementation of the cockle it is running in.
   */
  services: IServices;

  shellId: string;
  stdin: IJavaScriptInput;
  stdout: IOutput;
  stderr: IOutput;
  size: ISizeCallback;
  termios: Termios.ITermios;
}

/**
 * Context used to tab complete imported JavaScript commands.
 */
export interface IJavaScriptTabCompleteContext extends IBaseTabCompleteContext {
  environment: Environment;
  fileSystem: IFileSystem;
}
