# cockle

[![codecov](https://codecov.io/gh/jupyterlite/cockle/graph/badge.svg)](https://codecov.io/gh/jupyterlite/cockle)

In-browser bash-like shell implemented in a combination of TypeScript and WebAssembly.

Used in the [JupyterLite terminal extension](https://github.com/jupyterlite/terminal).

Try it out outside of JupyterLite on GitHub Pages at https://jupyterlite.github.io/cockle.

<img alt="Demo" src="demo.png" width="800px">

Commands of the following types are supported:

1. Built-in TypeScript commands such as `history`. The source code for these is within this repo.
2. WebAssembly commands, from C/C++ source code, compiled into `.js` and `.wasm` files.
   These are usually built by [Emscripten-forge](https://emscripten-forge.org/) although they can be
   manually built, and are added to a deployment during the deployment build process.
3. JavaScript commands that are loaded and run in the same as WebAssembly commands except they have
   a `.js` file and no `.wasm` file. There is an example of creating a JavaScript command from
   TypeScript source code for use in the Jupyterlite terminal in the
   [terminal-javascript-command](https://github.com/ianthomas23/terminal-javascript-command) repo.
4. External commands which are TypeScript commands that run in the main browser UI thread rather
   than the WebWorker that the `cockle` shell runs in. These are registered when a `cockle` `Shell`
   is constructed. There is an example of an external command which is packaged as a JupyterLite
   extension in the
   [terminal-external-command](https://github.com/ianthomas23/terminal-external-command) repo.

[Emscripten-forge](https://emscripten-forge.org/) packages containing WebAssembly commands that are
currently supported and tested are as follows. Each package contains a single commmand with the same
name as the package unless otherwise specified:

- `awk`
- `coreutils`: multiple core commands including `cat`, `cp`, `echo`, `ls`, `mkdir`, `mv`, `rm`, `touch`, `uname`, and `wc`
- `findutils`: `find` command
- [`git2cpp`](https://git2cpp.readthedocs.io/): a `git` implementation
- `grep`
- `jq`
- `less`
- `lua`
- `nano`
- `ripgrep`: `rg` command
- `sed`
- `tree`
- `vim`

## Command substitution

Use `$(command)` to insert a command's standard output into another command:

```sh
echo "Hello $(echo world)"
RESULT=$(echo -e 'first\nsecond')
echo "$RESULT"
$(echo echo) "command names work too"
```

Substitutions can be nested and can contain pipelines and redirections. Trailing newlines are
removed. Double quotes preserve spaces and embedded newlines; unquoted output undergoes word
splitting and filename expansion. Single quotes and an escaped `$` keep `$(...)` literal.
Substitutions also work in assignments, redirection targets, here strings and unquoted heredocs.

Commands run with a copy of the shell's variables, aliases and current directory. Changes to those
do not escape the substitution, but filesystem writes do. Standard error is not captured unless
redirected to standard output. An assignment-only command returns its last substitution's exit
status; otherwise the outer command determines the status.

## Version compatibility

The filesystem used in `cockle` is built using a specific version of Emscripten, and for maximum
compatibility the WebAssembly commands used in `cockle` should be built using the same version of
Emscripten. WebAssembly commands built on Emscripten-forge are hosted on different
[prefix.dev](https://prefix.dev/channels) channels depending on the Emscripten version.

| `cockle` version    | `emscripten` version | `prefix.dev` channel   |
| ------------------- | -------------------- | ---------------------- |
| >= 1.9.0            | 6.0.8                | `emscripten-forge/6x`  |
| >= 1.4.0            | 4.0.9                | `emscripten-forge-4x`  |
| >= 0.1.14, <= 1.3.0 | 3.1.73               | `emscripten-forge-dev` |

## Build

```bash
micromamba env create -f environment-dev.yml
micromamba activate cockle
npm install
npm run build
npm run lint:check
```

You can use `conda`, `mamba` or `pixi` instead of `micromamba` here. A copy of
`micromamba` is installed into the `cockle` environment; this is needed to support the
`emscripten-wasm32` platform in the demo and tests.

## Demo

The `cockle` repository includes a demo so that you can easily try it out interactively in a web
browser. Once you have built `cockle`, build and serve the demo using:

```bash
cd demo
npm install
npm run build
npm run serve
```

This serves the demo locally on two separate ports:

- http://localhost:4500/ without cross-origin headers using a [Comlink](https://github.com/googlechromelabs/comlink) web worker.
- http://localhost:4501/ with cross-origin headers using a [Coincident](https://github.com/WebReflection/coincident) web worker.

Use `cockle-config --worker` to check which web worker is being used.

The Coincident web worker supports synchronous `stdin` via both SharedArrayBuffer and Service Worker,
the Comlink web worker only via Service Worker. Use `cockle-config stdin` to check the current
settings, and `cockle-config stdin sab` or `cockle-config stdin sw` to switch to using
SharedArrayBuffer or ServiceWorker respectively, if supported.

The demo can also be served with a local CORS proxy which is useful for trying out `git clone` of
remote repositories. For this use:

```bash
npm run serve-with-cors-proxy
```

The demo deployment at https://jupyterlite.github.io/cockle is served without cross-origin headers
as that is not supported by GitHub Pages.

---

## Testing

The `test` directory contains unit tests and playwright integration tests which can be built and run
as follows:

```bash
cd test
npm install
npx playwright install --with-deps chromium
npm run build
npm run test
```

You can interactively run individual playwright tests using `npm run test:integration:ui`.

The integration tests run in Chromium by default. To also run them in Firefox and WebKit, install
those browsers using `npx playwright install --with-deps firefox webkit` and then use
`npm run test:integration:all` to run in all browsers, or
`npm run test:integration:all -- --project firefox` to run in just one.

The testing framework serves its own CORS proxy using
[cors-anywhere](https://github.com/Rob--W/cors-anywhere) so that `git clone` of github repositories
can be tested without using an external CORS proxy that may be rate limited or otherwise restricted.

In addition, the `demo` directory contains separate visual tests that can be run in the same way.
Only Linux screenshots are stored within the repository. If a pull request changes the screenshots,
wait for the `Visual tests` job of the `Test` workflow to finish and then add a comment containing
"Please update snapshots" to commit the new screenshots to the pull request. This needs write access
to the repository.

Coverage for `src/*.ts` is opt-in, as collecting it slows the tests down. Run `npm run test:coverage`,
or prefix any test command with `COVERAGE=1`:

```bash
cd test
npm run test:coverage            # unit tests, then integration tests, with coverage
COVERAGE=1 npm run test:unit     # or any other test command
```

Each suite then writes its own report to the top level of the repository while it runs:

- `.coverage/unit/` from the Jest unit tests.
- `.coverage/integration/` from the Playwright integration tests.

Both directories contain an `index.html` to open in a browser for per-file and per-line coverage, plus
an `lcov.info` with paths relative to the repository root, for editor coverage gutters and CI tools. A
console summary is printed when each suite finishes. The `.coverage/` directory is git-ignored, and CI
collects coverage on Linux only, uploading it as the `cockle-coverage` artifact. CI also uploads both
`lcov.info` files to [Codecov](https://codecov.io), with the flags `unit` and `integration`.
