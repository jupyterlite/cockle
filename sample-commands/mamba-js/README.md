# mamba-js

JavaScript command to install and manipulate an emscripten-forge environment in the emscripten file
system, so that the commands of installed packages can be run directly from the command line. It
uses [@emscripten-forge/mambajs](https://github.com/emscripten-forge/mambajs) for the package
management, and is used in testing and in the demo.

Example use:

```bash
mamba-js install gzip
mamba-js list
mamba-js remove gzip
```

Use `mamba-js --help` and `mamba-js <subcommand> --help` for the available options.

TypeScript source code is in the `src` directory and compiled JavaScript in the `lib` directory,
which is checked into git so that it does not have to be rebuilt for testing. The command needs to
be rebuilt whenever there is a change to its source code, to the versions of its dependencies, or to
the API exported by `cockle` for such commands, using:

```bash
npm install
npm run build
```

## Known limitations

`mamba-js install` and `mamba-js remove` are not atomic. The files of packages are added to and
removed from the file system first, and the record of what is installed, in `/etc/mamba-js.lock`,
is only updated if all of that succeeds. If a command fails part way through, the file system and
the record no longer agree:

- After a failed `install`, files of some packages may exist that `mamba-js list` does not show
  and `mamba-js remove` cannot remove.
- After a failed `remove`, files may have been deleted for packages that `mamba-js list` still
  shows.

Causes of such a failure include a package that cannot be downloaded, and a package containing
files outside of the top-level directories that `cockle` shares between commands, which are listed
in `NON_WASM_DIRECTORIES_SHARED` in `src/shared_fs.ts`.
