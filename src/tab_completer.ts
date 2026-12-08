import { ansi } from './ansi';
import type { IEnableBufferedStdinCallback } from './callback_internal';
import { stringWidth } from './char_width';
import type { ICommandLine } from './command_line';
import type { IRunContext } from './context';
import { CommandNode, parse } from './parse';
import { findCommandRunner, matchExeNames } from './shell_impl/find_exe';
import type { ITabCompleteResult } from './tab_complete';
import { PathType } from './tab_complete';
import type { Termios } from './termios';
import type { RuntimeExports } from './types/wasm_module';
import { longestStartsWith, toColumns, wordAtCursor } from './utils';

export class TabCompleter {
  /**
   * Note: do not use context's stdin/stdout/stderr, use context.workerIO instead.
   */
  constructor(
    readonly context: IRunContext,
    readonly enableBufferedStdinCallback: IEnableBufferedStdinCallback,
    readonly termios: Termios.Termios
  ) {}

  async complete(commandLine: ICommandLine): Promise<ICommandLine> {
    const text = commandLine.text.slice(0, commandLine.cursorIndex);
    const suffix = commandLine.text.slice(commandLine.cursorIndex);

    // Complete the whole word containing the cursor, not just the part before it.
    const [wordStart, wordEnd] = wordAtCursor(commandLine.text, commandLine.cursorIndex);

    const parsed = parse(text, false);
    const lastParsedNode = parsed.at(-1); // Deal with multiple commands in commandLine.
    const isCommand =
      !text.endsWith(' ') && (lastParsedNode === undefined || lastParsedNode.lastToken()[1]);
    let tokenToComplete = commandLine.text.slice(wordStart, wordEnd);

    // Get possible matches, default is to match path.
    let tabCompleteResult: ITabCompleteResult = { pathType: PathType.Any };
    if (isCommand) {
      // A command containing a slash is a path, so use the default.
      if (!tokenToComplete.includes('/')) {
        tabCompleteResult = { possibles: this._getPossibleCompletionsCommand(tokenToComplete) };
      }
    } else if (lastParsedNode instanceof CommandNode) {
      const commandNode = lastParsedNode as CommandNode;
      const name = commandNode.name?.value ?? '';
      const { commandRegistry, environment, fileSystem } = this.context;
      const runner = findCommandRunner(name, commandRegistry, environment, fileSystem);
      if (runner !== null && runner.tabComplete !== undefined) {
        // The last argument is the word being completed. It replaces the last parsed argument
        // when the cursor is in the middle of it, otherwise it is a new argument.
        const args = commandNode.suffix.map(token => token.value);
        if (args.length > 0 && commandLine.cursorIndex !== wordStart) {
          args[args.length - 1] = tokenToComplete;
        } else {
          args.push(tokenToComplete);
        }
        tabCompleteResult = await runner.tabComplete({
          name,
          args,
          commandRegistry,
          environment,
          fileSystem,
          shellId: this.context.shellId,
          stdinContext: this.context.stdinContext
        });
      }
    }

    const possibles = tabCompleteResult.possibles ?? [];
    if (tabCompleteResult.pathType !== undefined) {
      // FileSystem matches are special as slashes can modify commandLine and tokenToComplete.
      let pathPossibles: string[];
      [commandLine, tokenToComplete, pathPossibles] = this._getPossibleCompletionsFileSystem(
        commandLine,
        tokenToComplete,
        tabCompleteResult.pathType
      );
      possibles.push(...pathPossibles);
    }

    if (possibles.length === 0) {
      return commandLine;
    }

    possibles.sort();

    // If a single possible match, complete using it.
    if (possibles.length === 1) {
      let extra = possibles[0].slice(tokenToComplete.length);
      if (!extra.endsWith('/') && wordEnd === commandLine.text.length) {
        extra += ' ';
      }
      return this._insertCompletion(commandLine, wordEnd, extra);
    }

    // If all the possible matches start with the same text that is longer than the word being
    // completed, complete up to that.
    const startsWith = longestStartsWith(possibles, tokenToComplete.length);
    if (startsWith.length > tokenToComplete.length) {
      const extra = startsWith.slice(tokenToComplete.length);
      return this._insertCompletion(commandLine, wordEnd, extra);
    }

    await this._showPossibleCompletions(commandLine, suffix, possibles);
    return commandLine;
  }

  /**
   * Insert text at the end of the word being completed, which may be after the cursor. The
   * remainder of the command line is unchanged and the cursor is moved to the end of the
   * inserted text.
   * @param commandLine The current command line object.
   * @param wordEnd The index at the end of the word being completed.
   * @param extra The text to insert at the end of the word.
   * @returns The updated command line object.
   */
  private _insertCompletion(
    commandLine: ICommandLine,
    wordEnd: number,
    extra: string
  ): ICommandLine {
    if (extra.length === 0) {
      return commandLine;
    }

    const { text, cursorIndex } = commandLine;
    const afterWord = text.slice(wordEnd);

    commandLine.text = text.slice(0, wordEnd) + extra + afterWord;
    commandLine.cursorIndex = wordEnd + extra.length;
    this.context.workerIO.write(
      text.slice(cursorIndex, wordEnd) + extra + afterWord + ansi.cursorLeft(stringWidth(afterWord))
    );
    return commandLine;
  }

  private _getPossibleCompletionsCommand(tokenToComplete: string): string[] {
    const { aliases, commandRegistry, environment, fileSystem } = this.context;
    const commandMatches = commandRegistry.match(tokenToComplete);
    const aliasMatches = aliases.match(tokenToComplete);
    const exeNameMatches = matchExeNames(tokenToComplete, environment, fileSystem);
    // Combine, removing duplicates.
    return [...new Set([...commandMatches, ...aliasMatches, ...exeNameMatches])];
  }

  private _getPossibleCompletionsFileSystem(
    commandLine: ICommandLine,
    tokenToComplete: string,
    pathType: PathType
  ): [ICommandLine, string, string[]] {
    // Need to support restricting to only files and only directories.
    const { FS, PATH } = this.context.fileSystem;

    if (!tokenToComplete) {
      // If tokenToComplete is empty, want all possibles in cwd.
      tokenToComplete = './';
    }

    // A leading ~ is the home directory. Only the end of the path is completed, so the ~ is kept
    // in the command line.
    const home = this.context.environment.get('HOME');
    if (home !== undefined) {
      if (tokenToComplete === '~') {
        return [commandLine, tokenToComplete, ['~/']];
      }
      if (tokenToComplete.startsWith('~/')) {
        tokenToComplete = home + tokenToComplete.slice(1);
      }
    }

    const endsWithSlash = tokenToComplete.endsWith('/');
    const prev = [undefined, '/'];
    const doubleDot = tokenToComplete.endsWith('..') && prev.includes(tokenToComplete.at(-3));
    const singleDot =
      !doubleDot && tokenToComplete.endsWith('.') && prev.includes(tokenToComplete.at(-2));
    const isDot = singleDot || doubleDot;

    if (doubleDot) {
      // Remove final dot for analyzePath otherwise it returns the parent directory.
      tokenToComplete = tokenToComplete.slice(0, -1);
    }

    // Obtain parentPath and prefix (start of filename to match in parentPath)
    const analyze = FS.analyzePath(tokenToComplete, true);
    const parentPath: string = endsWithSlash || isDot ? analyze.path : analyze.parentPath;
    const prefix: string = isDot ? (singleDot ? '.' : '..') : endsWithSlash ? '' : analyze.name;

    // Get all files/directories in parentPath.
    let possibles: string[] = FS.readdir(parentPath);

    if (endsWithSlash) {
      // Exclude possibles starting with .
      possibles = possibles.filter((path: string) => !path.startsWith('.'));
    }

    // Filter for correct string prefix
    possibles = possibles.filter((path: string) => path.startsWith(prefix));

    const fsCache = new FSCache(FS);

    // Filter by file/directory type.
    if (pathType === PathType.Directory) {
      possibles = possibles.filter(path => fsCache.isDir(PATH.join(parentPath, path)));
    } else if (pathType === PathType.File) {
      possibles = possibles.filter(path => fsCache.isFile(PATH.join(parentPath, path)));
    }

    if (pathType !== PathType.File) {
      // Directories are displayed with appended /
      possibles = possibles.map((path: string) =>
        fsCache.isDir(PATH.join(parentPath, path)) ? path + '/' : path
      );
    }

    // Replate tokenToComplete with prefix, so that parent directories are removed.
    return [commandLine, prefix, possibles];
  }

  private async _showPossibleCompletions(
    commandLine: ICommandLine,
    suffix: string,
    possibles: string[]
  ): Promise<void> {
    // Write all the possibles completions in columns across the terminal, and re-output the same
    // command line. Maybe prompt user first, if there are many possible completions.
    const { environment, size } = this.context;
    const { rows, columns } = size();
    const lines = toColumns(possibles, columns);

    // Display immediately or prompt user to confirm first?
    let showPossibles = true;
    if (possibles.length > 99 || (rows > 0 && lines.length > rows - 2)) {
      showPossibles = await this._yesNoPrompt(
        `Display all ${possibles.length} possibilities (y or n)?`
      );
    }

    let output = '\n';
    if (showPossibles) {
      output += lines.join('\n') + '\n';
    }

    // Rewrite prompt and command line.
    this.context.workerIO.write(
      output + environment.getPrompt(1) + commandLine.text + ansi.cursorLeft(stringWidth(suffix))
    );
  }

  /**
   * Prompt the user
   */
  private async _yesNoPrompt(prompt: string): Promise<boolean> {
    const { workerIO } = this.context;
    workerIO.write('\n' + prompt);

    await this.enableBufferedStdinCallback(true);
    this.termios.setRawMode();

    let ret = false;
    let haveResponse = false;
    while (!haveResponse) {
      const read = await workerIO.readAsync(1, -1);
      if (read.length > 0) {
        const char = read[0];
        if (char === 121) {
          // 121='y'
          ret = true;
          haveResponse = true;
        } else if ([3, 4, 110].includes(char)) {
          // 3=ETX, 4=EOT, 110='n'
          haveResponse = true;
        }
      }
    }

    this.termios.setDefault();
    await this.enableBufferedStdinCallback(false);
    return ret;
  }
}

/**
 * Short-term cache for FS stat information, assumes file system is read-only so cache is not
 * necessarily valid if a file/directory is modified.
 * Only used in TabCompleter, but may be of use elsewhere.
 * TODO: need type info for FS.stat return.
 */
class FSCache {
  constructor(readonly FS: typeof RuntimeExports.FS) {}

  isDir(fullPath: string): boolean {
    return this.FS.isDir(this._stat(fullPath).mode);
  }

  isFile(fullPath: string): boolean {
    return this.FS.isFile(this._stat(fullPath).mode);
  }

  private _stat(fullPath: string): any {
    let stat = this._statCache.get(fullPath);
    if (stat === undefined) {
      stat = this.FS.stat(fullPath, false);
      this._statCache.set(fullPath, stat);
    }
    return stat;
  }

  private _statCache = new Map<string, any>();
}
