import type { CommandRegistry } from '../commands';
import type { IStdinContext } from '../context';
import type { Environment } from '../environment';
import type { IFileSystem } from '../file_system';

/**
 * Minimal context for tab completion that is common to all command types.
 */
export interface IBaseTabCompleteContext {
  /**
   * Name of the command, as called. May be a simple command name, or an absolute or relative path.
   */
  name: string;

  /**
   * Command arguments. The last argument is the one to tab complete and may be an empty string.
   */
  args: string[];

  /**
   * ID of the shell in which the tab completion is taking place.
   */
  shellId: string;
}

/**
 * Context within which to call ICommandRunner.tabComplete().
 */
export interface ITabCompleteContext extends IBaseTabCompleteContext {
  commandRegistry: CommandRegistry;
  environment: Environment;
  fileSystem: IFileSystem;
  stdinContext: IStdinContext;
}
