# sample-commands

Sample commands of the following types that are used in both the `demo` and the `tests`:

- `external`: external commands that run in the main UI thread, registered using the
  `externalCommands` shell option.
- `mamba-js`: JavaScript command to install packages from emscripten-forge, see
  [mamba-js/README.md](mamba-js/README.md).
- `util-js`: JavaScript commands, see [util-js/README.md](util-js/README.md).
- `util-wasm`: WebAssembly commands, see [util-wasm/README.md](util-wasm/README.md).

Compiled outputs are only checked in if they cannot be built using `npm` alone. The `external`
commands are compiled by the `test` and `demo` builds and the `mamba-js` and `util-js` commands
are built automatically by the top-level build, so none of these have checked-in outputs. The
`util-wasm` commands need `emscripten` to build so their outputs are checked in.

The `util-js` and `util-wasm` commands are loaded using `local_directory` entries in
`test/cockle-config-in.json` and `demo/cockle-config-in.json`. The `mamba-js` command is registered
using the `javaScriptCommands` shell option.
