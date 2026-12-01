/**
 * Context for running external command.
 * This exists in the main UI thread unlike other contexts that exist in the webworker.
 */

import type { IServices } from './services';
import type { IBaseTabCompleteContext } from './tab_complete';
import type { ISizeCallback } from '../callback';
import type { ExternalEnvironment } from '../external_environment';
import type { IExternalInput, IExternalOutput } from '../io';
import type { IPosixSignalCallback, PosixSignal } from '../posix_signal';
import type { Termios } from '../termios';

/**
 * Context used to run an external command.
 */
export interface IExternalRunContext {
  name: string;
  args: string[];
  environment: ExternalEnvironment;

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
   * Services provided by cockle at runtime, such as a pager. These are the same services that are
   * available to JavaScript commands.
   */
  services: IServices;

  shellId: string;
  stdin: IExternalInput;
  stdout: IExternalOutput;
  stderr: IExternalOutput;
  size: ISizeCallback;
  termios: Termios.ITermios;
}

/**
 * Context used to tab complete an external command.
 */
export interface IExternalTabCompleteContext extends IBaseTabCompleteContext {
  /**
   * Copy of the shell's environment. This is read-only, any changes made to it are discarded.
   */
  environment: ExternalEnvironment;
}
