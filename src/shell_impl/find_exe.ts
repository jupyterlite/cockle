import type { CommandRegistry, ICommandRunner } from '../commands';
import { FileCommandModule } from '../commands/file_command_module';
import type { IFileSystem } from '../file_system';

/**
 * Find the file `<name>.js` for a command name, in the same way as `which`, and return the path for
 * it. If the name already ends with `.js` it is used as it is.
 *
 * If the name contains a `/` it is used as a path, either absolute or relative to the current
 * working directory, and `PATH` is not searched. Otherwise each directory of the `PATH` environment
 * variable, which is a colon-separated list, is checked in order. An empty entry in `PATH` means
 * the current working directory.
 *
 * @returns The path of the first matching file, which is not normalised, or null if there is no
 * such file.
 */
export function findExePath(
  name: string,
  environment: ReadonlyMap<string, string>,
  fileSystem: IFileSystem
): string | null {
  if (name === '') {
    return null;
  }

  const jsName = name.endsWith('.js') ? name : `${name}.js`;

  if (name.includes('/')) {
    return isFile(jsName, fileSystem) ? jsName : null;
  }

  const path = environment.get('PATH');
  if (path === undefined) {
    return null;
  }
  for (const dir of path.split(':')) {
    const filename = `${dir === '' ? '.' : dir}/${jsName}`;
    if (isFile(filename, fileSystem)) {
      return filename;
    }
  }
  return null;
}

/**
 * Find the runner for a command name. A file found by `findExePath` is used in preference to a
 * command in the CommandRegistry.
 * @returns The runner, or null if there is no such command.
 */
export function findCommandRunner(
  name: string,
  commandRegistry: CommandRegistry,
  environment: ReadonlyMap<string, string>,
  fileSystem: IFileSystem
): ICommandRunner | null {
  const exePath = findExePath(name, environment, fileSystem);
  return exePath !== null
    ? new FileCommandModule(exePath, fileSystem).runner
    : commandRegistry.get(name);
}

/**
 * Return the names of the commands that are files in the directories of the `PATH` environment
 * variable and start with the specified string. The names do not include the `.js` extension.
 */
export function matchExeNames(
  start: string,
  environment: ReadonlyMap<string, string>,
  fileSystem: IFileSystem
): string[] {
  const path = environment.get('PATH');
  if (path === undefined) {
    return [];
  }
  const names = new Set<string>();
  for (const dir of path.split(':')) {
    const directory = dir === '' ? '.' : dir;
    let files: string[];
    try {
      files = fileSystem.FS.readdir(directory);
    } catch {
      // Ignore directory that cannot be read.
      continue;
    }
    for (const file of files) {
      if (!file.startsWith(start) || !file.endsWith('.js')) {
        continue;
      }
      if (isFile(`${directory}/${file}`, fileSystem)) {
        names.add(file.slice(0, -'.js'.length));
      }
    }
  }
  return [...names];
}

/**
 * Return true if the path is a file. A relative path is resolved by FS.analyzePath using the
 * current working directory.
 */
function isFile(path: string, fileSystem: IFileSystem): boolean {
  const { FS } = fileSystem;
  const info = FS.analyzePath(path);
  return info.exists && FS.isFile(info.object.mode);
}
