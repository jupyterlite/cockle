import type { ILock } from '@emscripten-forge/mambajs';
import {
  install,
  MAMBAJS_LOCK_VERSION,
  packageNameFromSpec,
  remove,
  showPackagesList,
  updatePackagesInEmscriptenFS
} from '@emscripten-forge/mambajs';
import mambajsPackage from '@emscripten-forge/mambajs/package.json';
import type { IInstalledData, ILogger } from '@emscripten-forge/mambajs-core';
import { getPythonVersion } from '@emscripten-forge/mambajs-core';
import { initUntarJS } from '@emscripten-forge/untarjs';
import untarjsPackage from '@emscripten-forge/untarjs/package.json';
import type {
  IJavaScriptRunContext,
  IJavaScriptTabCompleteContext,
  ITabCompleteResult
} from '@jupyterlite/cockle';
import {
  BooleanArgument,
  CommandArguments,
  ExitCode,
  MultiStringArgument,
  PositionalArguments,
  StringArgument,
  SubcommandArguments
} from '@jupyterlite/cockle';

// ---------- Command Arguments ----------

class InstallSubcommand extends SubcommandArguments {
  positional = new PositionalArguments();
  channel = new MultiStringArgument(
    'c',
    'channel',
    'A channel to install packages from. If not specified, a new environment uses defaults of ' +
      DEFAULT_CHANNELS.join(' ') +
      ' and an existing one keeps its channels'
  );
  platform = new StringArgument(
    'p',
    'platform',
    `Platform such as 'emscripten-wasm64', default is '${DEFAULT_PLATFORM}'`
  );
}

class ListSubcommand extends SubcommandArguments {}

class RemoveSubcommand extends SubcommandArguments {
  positional = new PositionalArguments({
    tabComplete: async (context: IJavaScriptTabCompleteContext) => ({
      possibles: installedPackageNames(context)
    })
  });
}

class MambaJsArguments extends CommandArguments {
  description =
    'mamba-js is a cockle JavaScript command to install and manipulate an\n' +
    'emscripten-forge environment in the emscripten file system so that\n' +
    'installed commands can be run directly from the command line.\n' +
    '\n' +
    'It uses @emscripten-forge/mambajs for the package management.';
  version = new BooleanArgument('v', 'version', 'Show mambajs and untarjs versions');
  help = new BooleanArgument('h', 'help', 'Display this help and exit');
  subcommands = {
    list: new ListSubcommand('list', 'List installed packages.').fallthrough(this.help),
    install: new InstallSubcommand('install', 'Install packages.').fallthrough(this.help),
    remove: new RemoveSubcommand('remove', 'Remove installed packages.').fallthrough(this.help)
  };
}

// ---------- Run command ----------

export async function run(context: IJavaScriptRunContext): Promise<number> {
  try {
    const args = new MambaJsArguments().parse(context.args);
    const { subcommands } = args;

    // Also show help if there is nothing to do.
    if (args.help.isSet || !(args.version.isSet || args.isSubcommandSet)) {
      const subcommand = Object.values(subcommands).find(sub => sub.isSet);
      (subcommand ?? args).writeHelp(context.stdout);
      return ExitCode.SUCCESS;
    }

    if (args.version.isSet) {
      context.stdout.write(
        `mamba-js using @emscripten-forge/mambajs ${mambajsPackage.version} and @emscripten-forge/untarjs ${untarjsPackage.version}\n`
      );
      return ExitCode.SUCCESS;
    }

    const logger = createLogger(context);

    if (subcommands.install.isSet) {
      const subcommand = subcommands.install;
      const packages = subcommand.positional.strings;
      if (packages.length === 0) {
        throw new Error('No packages specified');
      }
      const existing = loadEnvLock(context);

      // The default channels are only used for a new environment, an existing one keeps its
      // channels.
      const channels = subcommand.channel.isSet
        ? subcommand.channel.strings
        : existing === undefined
          ? DEFAULT_CHANNELS
          : undefined;

      // The platform is passed to mambajs in the lock, and is fixed once an environment exists.
      const platform = subcommand.platform.string ?? existing?.lock.platform ?? DEFAULT_PLATFORM;
      if (!isSupportedPlatform(platform)) {
        throw new Error(
          `Unsupported platform '${platform}', must be one of ${PLATFORMS.join(' ')}`
        );
      }
      if (existing !== undefined && existing.lock.platform !== platform) {
        throw new Error(
          `Environment uses platform '${existing.lock.platform}', cannot install for '${platform}'`
        );
      }

      const {
        lock: oldLock,
        paths: oldPaths,
        topLevelDirs
      } = existing ?? {
        lock: emptyLock(platform),
        paths: {},
        topLevelDirs: []
      };
      const newLock = await install(packages, oldLock, channels, logger);
      // Not atomic: if updateEnv fails part way through, the lock is not saved and no longer matches
      // the installed files.
      const paths = await updateEnv(context, oldLock, newLock, oldPaths, topLevelDirs);
      saveEnvLock(context, newLock, paths, topLevelDirs);
    } else if (subcommands.list.isSet) {
      const envLock = loadEnvLock(context);
      if (envLock !== undefined) {
        showPackagesList(envLock.lock, logger);
      }
    } else if (subcommands.remove.isSet) {
      const packages = args.subcommands.remove.positional.strings;
      if (packages.length === 0) {
        throw new Error('No packages specified');
      }

      const {
        lock: oldLock,
        paths: oldPaths,
        topLevelDirs
      } = loadEnvLock(context) ?? {
        lock: emptyLock(DEFAULT_PLATFORM),
        paths: {},
        topLevelDirs: []
      };
      let newLock = await remove(packages, oldLock, logger);
      if (oldLock.specs.every(spec => packages.includes(packageNameFromSpec(spec) ?? ''))) {
        // Workaround: mambajs returns the lock unchanged if no specs remain.
        newLock = { ...oldLock, specs: [], packages: {} };
      }
      // Not atomic: if updateEnv fails part way through, the lock is not saved and no longer matches
      // the installed files.
      const paths = await updateEnv(context, oldLock, newLock, oldPaths, topLevelDirs);
      saveEnvLock(context, newLock, paths, topLevelDirs);
    }
  } catch (err) {
    context.stderr.write(`${err}\n`);
    return ExitCode.GENERAL_ERROR;
  }

  return ExitCode.SUCCESS;
}

// ---------- Tab complete command ----------

export async function tabComplete(
  context: IJavaScriptTabCompleteContext
): Promise<ITabCompleteResult> {
  return await new MambaJsArguments().tabComplete(context);
}

// ---------- Internals ----------

const ENV_LOCK_FILE: string = '/etc/mamba-js.lock';
const PLATFORMS = ['emscripten-wasm32', 'emscripten-wasm64'] as const;
type Platform = (typeof PLATFORMS)[number];
const DEFAULT_PLATFORM: Platform = 'emscripten-wasm32';
const DEFAULT_CHANNELS = ['https://prefix.dev/emscripten-forge/6x', 'conda-forge'];
// Same as cockle's SharedFS.TOP_LEVEL_DIRECTORY_PERMISSIONS, which is not exported.
const TOP_LEVEL_DIRECTORY_PERMISSIONS = 0o770;
// Untarjs fetched from CDN to avoid bundling it with this command.
const UNTARJS_WASM_URL = `https://cdn.jsdelivr.net/npm/@emscripten-forge/untarjs@${untarjsPackage.version}/lib/unpack.wasm`;

function createLogger(context: IJavaScriptRunContext): ILogger {
  const { stderr, stdout } = context;
  return {
    log: (...msg) => stdout.write(msg.join(' ') + '\n'),
    warn: (...msg) => stderr.write(msg.join(' ') + '\n'),
    // mambajs throws after logging an error, and run() writes the thrown error.
    error: () => {}
  };
}
/**
 * Names of the explicitly installed packages, which are those that can be removed.
 */
function installedPackageNames(context: IJavaScriptTabCompleteContext): string[] {
  const specs = loadEnvLock(context)?.lock.specs ?? [];
  return specs.map(spec => packageNameFromSpec(spec)).filter(name => name !== null);
}

function emptyLock(platform: Platform): ILock {
  return {
    lockVersion: MAMBAJS_LOCK_VERSION,
    platform,
    specs: [],
    channels: [],
    channelInfo: {},
    packages: {},
    pipPackages: {}
  };
}

function isSupportedPlatform(platform: string): platform is Platform {
  return (PLATFORMS as readonly string[]).includes(platform);
}

/**
 * Load the lock, the paths of the installed files and the top-level directories created by
 * mamba-js, as saved by a previous call, if any.
 */
function loadEnvLock(
  context: IJavaScriptRunContext | IJavaScriptTabCompleteContext
): { lock: ILock; paths: IInstalledData['paths']; topLevelDirs: string[] } | undefined {
  const { FS } = context.fileSystem;
  if (!FS.analyzePath(ENV_LOCK_FILE).exists) {
    return undefined;
  }
  return JSON.parse(FS.readFile(ENV_LOCK_FILE, { encoding: 'utf8' }));
}

/**
 * Save the lock, the paths of the installed files and the top-level directories created by
 * mamba-js, so that later calls know what is installed.
 */
function saveEnvLock(
  context: IJavaScriptRunContext,
  lock: ILock,
  paths: IInstalledData['paths'],
  topLevelDirs: string[]
): void {
  const { FS } = context.fileSystem;
  FS.writeFile(ENV_LOCK_FILE, JSON.stringify({ lock, paths, topLevelDirs }));
}

/**
 * Update the installed files from those of oldLock to those of newLock, returning the new paths.
 * topLevelDirs are the top-level directories created by mamba-js, and are updated in place.
 */
async function updateEnv(
  context: IJavaScriptRunContext,
  oldLock: ILock,
  newLock: ILock,
  oldPaths: IInstalledData['paths'],
  topLevelDirs: string[]
): Promise<IInstalledData['paths']> {
  const { FS, PATH } = context.fileSystem;

  // mambajs removes directories that it empties, but top-level directories must be kept unless
  // they were created by mamba-js.
  const mambaFS = Object.create(FS);
  mambaFS.rmdir = (path: string) => {
    if (PATH.dirname(path) !== '/') {
      FS.rmdir(path);
    } else if (topLevelDirs.includes(path)) {
      FS.rmdir(path);
      topLevelDirs.splice(topLevelDirs.indexOf(path), 1);
    }
  };

  // mambajs creates directories without specifying permissions, but new top-level directories must
  // have the same permissions as the existing ones.
  mambaFS.mkdirTree = (path: string, mode?: number) => {
    const topLevelName = path.split('/').find(name => name !== '');
    if (topLevelName !== undefined && !FS.analyzePath(`/${topLevelName}`).exists) {
      FS.mkdir(`/${topLevelName}`, TOP_LEVEL_DIRECTORY_PERMISSIONS);
      topLevelDirs.push(`/${topLevelName}`);
    }
    FS.mkdirTree(path, mode);
  };

  // Minimal emscripten Module: mambajs uses FS and waits for run dependencies.
  const Module: any = {
    FS: mambaFS,
    addRunDependency: () => {},
    removeRunDependency: () => Module.monitorRunDependencies(0)
  };

  const untarjs = await initUntarJS(() => UNTARJS_WASM_URL);

  // mambajs creates directories relative to cwd but writes files to absolute paths.
  const cwd = FS.cwd();
  FS.chdir('/');

  // mambajs may create new top-level directories, so make the root directory writable whilst it
  // runs and restore its permissions afterwards.
  const rootMode = FS.stat('/').mode;
  FS.chmod('/', rootMode | 0o200);
  try {
    const { paths } = await updatePackagesInEmscriptenFS({
      oldLock,
      newLock,
      paths: oldPaths,
      Module,
      untarjs,
      // mambajs only looks for python in the new packages, so pass the version from the whole lock
      // otherwise noarch python packages are not relocated to lib/pythonX.Y/site-packages.
      pythonVersion: getPythonVersion(newLock)
    });
    return paths;
  } finally {
    FS.chmod('/', rootMode);
    FS.chdir(cwd);
  }
}
