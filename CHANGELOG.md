# Changelog

<!-- <START NEW CHANGELOG ENTRY> -->

## 1.10.1

Cockle 1.10.1 is a bug fix release to to address a prompt colour regression introduced in the 1.10.0 release.

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v1.10.0...b113beb20f24140fded24612b852587870fdade1))

### Bugs fixed

- Don't colour empty prompt [#417](https://github.com/jupyterlite/cockle/pull/417) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

The following people contributed discussions, new ideas, code and documentation contributions, and review.
See [our definition of contributors](https://github-activity.readthedocs.io/en/latest/use/#how-does-this-tool-define-contributions-in-the-reports).

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2026-12-10&to=2026-12-10&type=c))

@ianthomas23 ([activity](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2026-12-10..2026-12-10&type=Issues))

<!-- <END NEW CHANGELOG ENTRY> -->

## 1.10.0

Cockle 1.10.0 features significant improvements including support for `SIGWINCH` and `SIGINT` signals, improvements to quoting and escapes, a better default prompt using the `pwd`, new WASM commands `rg` (`ripgrep`) and `jq`, and a pager for JavaScript and External commands. There is experimental support for running JavaScript and WASM commands from the emscripten filesystem, and there is a new JavaScript command `mamba-js` to install command packages from Emscripten-forge for this purpose; more will follow on this in subsequent releases.

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v1.9.1...91c8f2a729036141697a04c102a245d084398763))

### Enhancements made

- Add `jq` command to demo and tests [#415](https://github.com/jupyterlite/cockle/pull/415) ([@ianthomas23](https://github.com/ianthomas23))
- Throttle zero-timeout poll to and from main thread [#414](https://github.com/jupyterlite/cockle/pull/414) ([@ianthomas23](https://github.com/ianthomas23))
- Improve `mamba-js` package installation [#411](https://github.com/jupyterlite/cockle/pull/411) ([@ianthomas23](https://github.com/ianthomas23))
- Add `mamba-js` JavaScript command to install packages from emscripten-forge [#407](https://github.com/jupyterlite/cockle/pull/407) ([@ianthomas23](https://github.com/ianthomas23))
- Add support for running commands from the emscripten filesystem via PATH [#406](https://github.com/jupyterlite/cockle/pull/406) ([@ianthomas23](https://github.com/ianthomas23))
- Pass environment and IFileSystem to tab completion callbacks [#405](https://github.com/jupyterlite/cockle/pull/405) ([@ianthomas23](https://github.com/ianthomas23))
- Support argument fallthrough and `cockle-config --simple`, add MultiStringArgument [#404](https://github.com/jupyterlite/cockle/pull/404) ([@ianthomas23](https://github.com/ianthomas23))
- Fix quoting and escaping of operators, aliases and variable names [#402](https://github.com/jupyterlite/cockle/pull/402) ([@Alex-PLACET](https://github.com/Alex-PLACET), [@ianthomas23](https://github.com/ianthomas23))
- Support ~ to represent the home directory [#400](https://github.com/jupyterlite/cockle/pull/400) ([@ianthomas23](https://github.com/ianthomas23))
- Handle double-width emojis [#397](https://github.com/jupyterlite/cockle/pull/397) ([@ianthomas23](https://github.com/ianthomas23))
- Use current directory as default prompt [#395](https://github.com/jupyterlite/cockle/pull/395) ([@ianthomas23](https://github.com/ianthomas23))
- Add `rg` command via `ripgrep` package [#394](https://github.com/jupyterlite/cockle/pull/394) ([@ianthomas23](https://github.com/ianthomas23))
- Implement termios in main thread, and support SIGINT [#391](https://github.com/jupyterlite/cockle/pull/391) ([@ianthomas23](https://github.com/ianthomas23))
- Add a pager for JavaScript and External commands [#390](https://github.com/jupyterlite/cockle/pull/390) ([@ianthomas23](https://github.com/ianthomas23))
- Support SIGWINCH posix signal [#388](https://github.com/jupyterlite/cockle/pull/388) ([@ianthomas23](https://github.com/ianthomas23))
- Don't set `LINES` and `COLUMNS` env vars [#387](https://github.com/jupyterlite/cockle/pull/387) ([@ianthomas23](https://github.com/ianthomas23))

### Bugs fixed

- Ensure command state change signal emitted if command throws [#413](https://github.com/jupyterlite/cockle/pull/413) ([@ianthomas23](https://github.com/ianthomas23))
- Report correct error message if exception thrown in js or external command [#412](https://github.com/jupyterlite/cockle/pull/412) ([@ianthomas23](https://github.com/ianthomas23))
- Poll with zero timeout should still check frontend for input [#410](https://github.com/jupyterlite/cockle/pull/410) ([@ianthomas23](https://github.com/ianthomas23))
- Send comlink worker output on the worker's own message channel [#398](https://github.com/jupyterlite/cockle/pull/398) ([@ianthomas23](https://github.com/ianthomas23))
- Fix bug piping large amounts of data to `less` [#393](https://github.com/jupyterlite/cockle/pull/393) ([@ianthomas23](https://github.com/ianthomas23))

### Maintenance and upkeep improvements

- Update build, test and demo dependencies [#416](https://github.com/jupyterlite/cockle/pull/416) ([@ianthomas23](https://github.com/ianthomas23))
- Remove circular dependency build warnings [#409](https://github.com/jupyterlite/cockle/pull/409) ([@ianthomas23](https://github.com/ianthomas23))
- Build JS commands during package build to avoid checking in compiled commands [#408](https://github.com/jupyterlite/cockle/pull/408) ([@ianthomas23](https://github.com/ianthomas23))
- Test on firefox and webkit as well as chromium [#399](https://github.com/jupyterlite/cockle/pull/399) ([@ianthomas23](https://github.com/ianthomas23))
- Update visual test snapshots from a PR comment [#396](https://github.com/jupyterlite/cockle/pull/396) ([@ianthomas23](https://github.com/ianthomas23))
- Improve gathering of coverage data [#392](https://github.com/jupyterlite/cockle/pull/392) ([@ianthomas23](https://github.com/ianthomas23))
- Move `util-js`, `util-wasm` and external commands to their own directory [#389](https://github.com/jupyterlite/cockle/pull/389) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

The following people contributed discussions, new ideas, code and documentation contributions, and review.
See [our definition of contributors](https://github-activity.readthedocs.io/en/latest/use/#how-does-this-tool-define-contributions-in-the-reports).

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2026-11-19&to=2026-12-10&type=c))

@Alex-PLACET ([activity](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3AAlex-PLACET+updated%3A2026-11-19..2026-12-10&type=Issues)) | @ianthomas23 ([activity](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2026-11-19..2026-12-10&type=Issues))

## 1.9.1

Cockle 1.9.1 is a bug fix release to address missing files in the 1.9.0 release.

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v1.9.0...4af9868a800f3e3d924e3df85f1be4e3ef823fd1))

### Bugs fixed

- Restore copying of `.d.ts` files into `lib/` during build [#386](https://github.com/jupyterlite/cockle/pull/386) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

The following people contributed discussions, new ideas, code and documentation contributions, and review.
See [our definition of contributors](https://github-activity.readthedocs.io/en/latest/use/#how-does-this-tool-define-contributions-in-the-reports).

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2026-11-19&to=2026-11-19&type=c))

@ianthomas23 ([activity](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2026-11-19..2026-11-19&type=Issues))

## 1.9.0

Cockle 1.9.0 features many improvements including switching to the `emscripten/6x` channel on Emscripten-forge, the addition of new commands `awk` and `find`, sharing the file system between wasm commands, and significant enhancements to command-line handling of redirections, tab completion, variable expansion, handling of Ctrl-C and Ctrl-D, and combining commands with `&&` and `||`.

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v1.8.0...5cc6f097c04053629b4bcf9e1452cf69c019bc36))

### Enhancements made

- Add new env var COCKLE_WASM_CHANNELS to replace default channels when deploying [#383](https://github.com/jupyterlite/cockle/pull/383) ([@ianthomas23](https://github.com/ianthomas23))
- Add `find` command [#378](https://github.com/jupyterlite/cockle/pull/378) ([@ianthomas23](https://github.com/ianthomas23))
- Use wasm32 packages built using emscripten 6.0.8 [#376](https://github.com/jupyterlite/cockle/pull/376) ([@ianthomas23](https://github.com/ianthomas23))
- Improve filename expansion [#375](https://github.com/jupyterlite/cockle/pull/375) ([@Alex-PLACET](https://github.com/Alex-PLACET), [@ianthomas23](https://github.com/ianthomas23))
- Add support for setting `user` and home directory [#373](https://github.com/jupyterlite/cockle/pull/373) ([@ianthomas23](https://github.com/ianthomas23), [@Alex-PLACET](https://github.com/Alex-PLACET))
- cockle-config | grep package produced no output fix [#371](https://github.com/jupyterlite/cockle/pull/371) ([@Alex-PLACET](https://github.com/Alex-PLACET), [@ianthomas23](https://github.com/ianthomas23))
- Support combining commands with && and || [#368](https://github.com/jupyterlite/cockle/pull/368) ([@Alex-PLACET](https://github.com/Alex-PLACET), [@ianthomas23](https://github.com/ianthomas23))
- Add base32 and base64 commands [#367](https://github.com/jupyterlite/cockle/pull/367) ([@Alex-PLACET](https://github.com/Alex-PLACET), [@ianthomas23](https://github.com/ianthomas23))
- Add code coverage [#365](https://github.com/jupyterlite/cockle/pull/365) ([@Alex-PLACET](https://github.com/Alex-PLACET), [@ianthomas23](https://github.com/ianthomas23))
- Add awk command [#364](https://github.com/jupyterlite/cockle/pull/364) ([@Alex-PLACET](https://github.com/Alex-PLACET), [@ianthomas23](https://github.com/ianthomas23))
- Support Ctrl-D to exit the shell [#363](https://github.com/jupyterlite/cockle/pull/363) ([@jtpio](https://github.com/jtpio), [@ianthomas23](https://github.com/ianthomas23))
- Add the support of variable definitions and expand [#359](https://github.com/jupyterlite/cockle/pull/359) ([@Alex-PLACET](https://github.com/Alex-PLACET), [@ianthomas23](https://github.com/ianthomas23))
- Share emscripten filesystem between wasm commands [#356](https://github.com/jupyterlite/cockle/pull/356) ([@ianthomas23](https://github.com/ianthomas23), [@Alex-PLACET](https://github.com/Alex-PLACET))
- Fix tab completion in middle of a word [#354](https://github.com/jupyterlite/cockle/pull/354) ([@Alex-PLACET](https://github.com/Alex-PLACET), [@ianthomas23](https://github.com/ianthomas23))
- Add redirections support [#351](https://github.com/jupyterlite/cockle/pull/351) ([@Alex-PLACET](https://github.com/Alex-PLACET), [@ianthomas23](https://github.com/ianthomas23))
- Add the support of CTRL-C [#346](https://github.com/jupyterlite/cockle/pull/346) ([@Alex-PLACET](https://github.com/Alex-PLACET), [@ianthomas23](https://github.com/ianthomas23))

### Bugs fixed

- Fix invisible characters typed/pasted into command line [#384](https://github.com/jupyterlite/cockle/pull/384) ([@ianthomas23](https://github.com/ianthomas23))
- Check redirect files before running commands [#372](https://github.com/jupyterlite/cockle/pull/372) ([@ianthomas23](https://github.com/ianthomas23), [@Alex-PLACET](https://github.com/Alex-PLACET))
- Fix service worker stdin replies being delivered to all pending requests [#360](https://github.com/jupyterlite/cockle/pull/360) ([@jtpio](https://github.com/jtpio), [@ianthomas23](https://github.com/ianthomas23))

### Maintenance and upkeep improvements

- Update README including screenshot prior to 1.9.0 release [#385](https://github.com/jupyterlite/cockle/pull/385) ([@ianthomas23](https://github.com/ianthomas23))
- Update emscripten-forge/4x channel [#382](https://github.com/jupyterlite/cockle/pull/382) ([@ianthomas23](https://github.com/ianthomas23))
- Changes to tests following `coreutils` update [#381](https://github.com/jupyterlite/cockle/pull/381) ([@ianthomas23](https://github.com/ianthomas23))
- Bump codecov/codecov-action from 5 to 7 in the actions group across 1 directory [#379](https://github.com/jupyterlite/cockle/pull/379) ([@ianthomas23](https://github.com/ianthomas23))
- Upload code coverage to codecov.io [#377](https://github.com/jupyterlite/cockle/pull/377) ([@ianthomas23](https://github.com/ianthomas23), [@Alex-PLACET](https://github.com/Alex-PLACET))
- Split tokenizer.ts [#370](https://github.com/jupyterlite/cockle/pull/370) ([@Alex-PLACET](https://github.com/Alex-PLACET), [@ianthomas23](https://github.com/ianthomas23))
- Split shell_impl.ts [#369](https://github.com/jupyterlite/cockle/pull/369) ([@Alex-PLACET](https://github.com/Alex-PLACET), [@ianthomas23](https://github.com/ianthomas23))
- Update eslint to version 10 [#357](https://github.com/jupyterlite/cockle/pull/357) ([@ianthomas23](https://github.com/ianthomas23), [@Alex-PLACET](https://github.com/Alex-PLACET))
- Update to typescript 6 [#353](https://github.com/jupyterlite/cockle/pull/353) ([@ianthomas23](https://github.com/ianthomas23), [@Alex-PLACET](https://github.com/Alex-PLACET))

### Documentation improvements

- Add two shells side-by-side to the demo [#362](https://github.com/jupyterlite/cockle/pull/362) ([@ianthomas23](https://github.com/ianthomas23), [@Alex-PLACET](https://github.com/Alex-PLACET))

### Contributors to this release

The following people contributed discussions, new ideas, code and documentation contributions, and review.
See [our definition of contributors](https://github-activity.readthedocs.io/en/latest/use/#how-does-this-tool-define-contributions-in-the-reports).

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2026-09-29&to=2026-11-19&type=c))

@Alex-PLACET ([activity](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3AAlex-PLACET+updated%3A2026-09-29..2026-11-19&type=Issues)) | @ianthomas23 ([activity](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2026-09-29..2026-11-19&type=Issues)) | @jtpio ([activity](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Ajtpio+updated%3A2026-09-29..2026-11-19&type=Issues))

## 1.8.0

Cockle 1.8.0 adds support for multiline inputs at the command prompt, and use of Ctrl-L to clear the screen. There are also improvements in support for asynchronous shared drives in JupyterLite.

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v1.7.1...c79a709b1a8f19a99741ea7add53f4ea179a027d))

### Enhancements made

- Add the support of input multiline [#344](https://github.com/jupyterlite/cockle/pull/344) ([@Alex-PLACET](https://github.com/Alex-PLACET), [@ianthomas23](https://github.com/ianthomas23))
- Support Ctrl-L to clear the screen [#343](https://github.com/jupyterlite/cockle/pull/343) ([@jtpio](https://github.com/jtpio), [@ianthomas23](https://github.com/ianthomas23))
- Allow for asynchronous initDriveFS [#342](https://github.com/jupyterlite/cockle/pull/342) ([@martinRenou](https://github.com/martinRenou), [@ianthomas23](https://github.com/ianthomas23))
- Add signal for command state changed [#340](https://github.com/jupyterlite/cockle/pull/340) ([@ianthomas23](https://github.com/ianthomas23))

### Bugs fixed

- Fix theme change altering prompt colour [#347](https://github.com/jupyterlite/cockle/pull/347) ([@ianthomas23](https://github.com/ianthomas23), [@Alex-PLACET](https://github.com/Alex-PLACET))

### Maintenance and upkeep improvements

- Support different lua versions in tests [#341](https://github.com/jupyterlite/cockle/pull/341) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

The following people contributed discussions, new ideas, code and documentation contributions, and review.
See [our definition of contributors](https://github-activity.readthedocs.io/en/latest/use/#how-does-this-tool-define-contributions-in-the-reports).

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2026-08-10&to=2026-09-29&type=c))

@Alex-PLACET ([activity](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3AAlex-PLACET+updated%3A2026-08-10..2026-09-29&type=Issues)) | @ianthomas23 ([activity](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2026-08-10..2026-09-29&type=Issues)) | @jtpio ([activity](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Ajtpio+updated%3A2026-08-10..2026-09-29&type=Issues)) | @martinRenou ([activity](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3AmartinRenou+updated%3A2026-08-10..2026-09-29&type=Issues))

## 1.8.0-a1

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v1.8.0-a0...47abd94bff7835e689211e6acc340dcb11e1ca37))

### Enhancements made

- Allow for asynchronous initDriveFS [#342](https://github.com/jupyterlite/cockle/pull/342) ([@martinRenou](https://github.com/martinRenou), [@ianthomas23](https://github.com/ianthomas23))

### Maintenance and upkeep improvements

- Support different lua versions in tests [#341](https://github.com/jupyterlite/cockle/pull/341) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

The following people contributed discussions, new ideas, code and documentation contributions, and review.
See [our definition of contributors](https://github-activity.readthedocs.io/en/latest/use/#how-does-this-tool-define-contributions-in-the-reports).

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2026-08-12&to=2026-09-11&type=c))

@ianthomas23 ([activity](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2026-08-12..2026-09-11&type=Issues)) | @martinRenou ([activity](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3AmartinRenou+updated%3A2026-08-12..2026-09-11&type=Issues))

## 1.8.0-a0

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v1.7.1...cfbc5cd59798707fc3a52258770a1135cdca852a))

### Enhancements made

- Add signal for command state changed [#340](https://github.com/jupyterlite/cockle/pull/340) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

The following people contributed discussions, new ideas, code and documentation contributions, and review.
See [our definition of contributors](https://github-activity.readthedocs.io/en/latest/use/#how-does-this-tool-define-contributions-in-the-reports).

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2026-08-10&to=2026-08-12&type=c))

@ianthomas23 ([activity](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2026-08-10..2026-08-12&type=Issues))

## 1.7.1

Cockle 1.7.1 is a bug fix release to support `micromamba 2.9.0`.

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v1.7.0...f27498b15580295f403a772bd5f5aa6008439998))

### Bugs fixed

- Micromamba 2.9 compatibility [#339](https://github.com/jupyterlite/cockle/pull/339) ([@ianthomas23](https://github.com/ianthomas23))

### Maintenance and upkeep improvements

- Add more git2cpp tests [#337](https://github.com/jupyterlite/cockle/pull/337) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

The following people contributed discussions, new ideas, code and documentation contributions, and review.
See [our definition of contributors](https://github-activity.readthedocs.io/en/latest/use/#how-does-this-tool-define-contributions-in-the-reports).

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2026-07-16&to=2026-08-10&type=c))

@ianthomas23 ([activity](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2026-07-16..2026-08-10&type=Issues))

## 1.7.0

Cockle `1.7.0` adds a new [coincident](https://github.com/WebReflection/coincident) web worker which is used in deployments that are served cross-origin isolated, otherwise the default [comlink](https://github.com/googlechromelabs/comlink) web worker is used. There is no functional change for users of Cockle or the JupyterLite terminal, but downstream developers who are inheriting from and modifying these libraries may have to make changes to support the choice of web worker.

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v1.6.0...aa81af72de9f45a5e75415b425483ca73d92c866))

### Enhancements made

- Update `coincident` from `1.2.3` to `4.1.1` [#336](https://github.com/jupyterlite/cockle/pull/336) ([@ianthomas23](https://github.com/ianthomas23))
- Implement a `coincident` web worker [#335](https://github.com/jupyterlite/cockle/pull/335) ([@ianthomas23](https://github.com/ianthomas23))

### Bugs fixed

- Fix handling of errors during `cd` [#333](https://github.com/jupyterlite/cockle/pull/333) ([@ianthomas23](https://github.com/ianthomas23))

### Maintenance and upkeep improvements

- Serve demo and tests using `static-handler` instead of `rspack-dev-server` [#334](https://github.com/jupyterlite/cockle/pull/334) ([@ianthomas23](https://github.com/ianthomas23))
- Split external `stdin` request into separate request and return calls [#332](https://github.com/jupyterlite/cockle/pull/332) ([@ianthomas23](https://github.com/ianthomas23))
- Separate calls to start and end external commands passed to/from webworker [#331](https://github.com/jupyterlite/cockle/pull/331) ([@ianthomas23](https://github.com/ianthomas23))
- Use typescript `Record` type [#330](https://github.com/jupyterlite/cockle/pull/330) ([@ianthomas23](https://github.com/ianthomas23))
- Colour demo border the same as terminal background [#329](https://github.com/jupyterlite/cockle/pull/329) ([@ianthomas23](https://github.com/ianthomas23))
- Refactor comlink worker [#328](https://github.com/jupyterlite/cockle/pull/328) ([@ianthomas23](https://github.com/ianthomas23))
- Update demo to use `xtermjs` 6 [#327](https://github.com/jupyterlite/cockle/pull/327) ([@ianthomas23](https://github.com/ianthomas23))
- Bump actions/checkout from 6 to 7 in the actions group [#326](https://github.com/jupyterlite/cockle/pull/326) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

The following people contributed discussions, new ideas, code and documentation contributions, and review.
See [our definition of contributors](https://github-activity.readthedocs.io/en/latest/use/#how-does-this-tool-define-contributions-in-the-reports).

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2026-06-22&to=2026-07-16&type=c))

@ianthomas23 ([activity](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2026-06-22..2026-07-16&type=Issues))

## 1.7.0-a1

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v1.7.0-a0...aa81af72de9f45a5e75415b425483ca73d92c866))

### Enhancements made

- Update coincident from 1.2.3 to 4.1.1 [#336](https://github.com/jupyterlite/cockle/pull/336) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

The following people contributed discussions, new ideas, code and documentation contributions, and review.
See [our definition of contributors](https://github-activity.readthedocs.io/en/latest/use/#how-does-this-tool-define-contributions-in-the-reports).

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2026-07-13&to=2026-07-16&type=c))

@ianthomas23 ([activity](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2026-07-13..2026-07-16&type=Issues))

## 1.7.0-a0

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v1.6.0...6fef29eeb6f97716444eabcf5a800a232b3a16aa))

### Enhancements made

- Implement a `coincident` web worker [#335](https://github.com/jupyterlite/cockle/pull/335) ([@ianthomas23](https://github.com/ianthomas23))

### Bugs fixed

- Fix handling of errors during `cd` [#333](https://github.com/jupyterlite/cockle/pull/333) ([@ianthomas23](https://github.com/ianthomas23))

### Maintenance and upkeep improvements

- Serve demo and tests using static-handler instead of rspack-dev-server [#334](https://github.com/jupyterlite/cockle/pull/334) ([@ianthomas23](https://github.com/ianthomas23))
- Split external stdin request into separate request and return calls [#332](https://github.com/jupyterlite/cockle/pull/332) ([@ianthomas23](https://github.com/ianthomas23))
- Separate calls to start and end external commands passed to/from webworker [#331](https://github.com/jupyterlite/cockle/pull/331) ([@ianthomas23](https://github.com/ianthomas23))
- Use typescript Record type [#330](https://github.com/jupyterlite/cockle/pull/330) ([@ianthomas23](https://github.com/ianthomas23))
- Colour demo border the same as terminal background [#329](https://github.com/jupyterlite/cockle/pull/329) ([@ianthomas23](https://github.com/ianthomas23))
- Refactor comlink worker [#328](https://github.com/jupyterlite/cockle/pull/328) ([@ianthomas23](https://github.com/ianthomas23))
- Update demo to use `xtermjs` 6 [#327](https://github.com/jupyterlite/cockle/pull/327) ([@ianthomas23](https://github.com/ianthomas23))
- Bump actions/checkout from 6 to 7 in the actions group [#326](https://github.com/jupyterlite/cockle/pull/326) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

The following people contributed discussions, new ideas, code and documentation contributions, and review.
See [our definition of contributors](https://github-activity.readthedocs.io/en/latest/use/#how-does-this-tool-define-contributions-in-the-reports).

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2026-06-22&to=2026-07-13&type=c))

@ianthomas23 ([activity](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2026-06-22..2026-07-13&type=Issues))

## 1.6.0

Cockle `1.6.0` add a new `wasmUrlQueryParams` callback to `IShell.IOptions` to allow query params to be appended to fetches of JS/wasm commands at runtime, and adds support for passing an `ISize` object to `IShell.setSize` which is now the preferred approach.

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v1.5.1...4e409327c492726c7731ddda0e8963a439b03e35))

### Enhancements made

- Support passing `ISize` object to `IShell.setSize` [#325](https://github.com/jupyterlite/cockle/pull/325) ([@ianthomas23](https://github.com/ianthomas23))
- Use `ISize` object internally and in JS/external commands [#324](https://github.com/jupyterlite/cockle/pull/324) ([@ianthomas23](https://github.com/ianthomas23))
- Add `ready` and `size` properties to `IShell` [#322](https://github.com/jupyterlite/cockle/pull/322) ([@ianthomas23](https://github.com/ianthomas23))
- Do not store `options` in `BaseShell` [#321](https://github.com/jupyterlite/cockle/pull/321) ([@ianthomas23](https://github.com/ianthomas23))
- Add optional callback to add query params to fetches of files at runtime [#319](https://github.com/jupyterlite/cockle/pull/319) ([@ianthomas23](https://github.com/ianthomas23))

### Maintenance and upkeep improvements

- Update dev, demo and test `npm` dependencies [#320](https://github.com/jupyterlite/cockle/pull/320) ([@ianthomas23](https://github.com/ianthomas23))

### Documentation improvements

- Update readme in preparation for 1.6.0 release [#323](https://github.com/jupyterlite/cockle/pull/323) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

The following people contributed discussions, new ideas, code and documentation contributions, and review.
See [our definition of contributors](https://github-activity.readthedocs.io/en/latest/use/#how-does-this-tool-define-contributions-in-the-reports).

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2026-05-14&to=2026-06-22&type=c))

@ianthomas23 ([activity](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2026-05-14..2026-06-22&type=Issues))

## 1.5.2-a1

Dev release to try out changes downstream.

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v1.5.2-a0...d398ca844cab9726ab705cd88ec7d2799279a2e4))

### Enhancements made

- Add `ready` and `size` properties to `IShell` [#322](https://github.com/jupyterlite/cockle/pull/322) ([@ianthomas23](https://github.com/ianthomas23))
- Do not store `options` in `BaseShell` [#321](https://github.com/jupyterlite/cockle/pull/321) ([@ianthomas23](https://github.com/ianthomas23))

### Maintenance and upkeep improvements

- Update dev, demo and test npm dependencies [#320](https://github.com/jupyterlite/cockle/pull/320) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

The following people contributed discussions, new ideas, code and documentation contributions, and review.
See [our definition of contributors](https://github-activity.readthedocs.io/en/latest/use/#how-does-this-tool-define-contributions-in-the-reports).

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2026-05-29&to=2026-06-11&type=c))

@ianthomas23 ([activity](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2026-05-29..2026-06-11&type=Issues))

## 1.5.2-a0

Dev release to try out changes downstream.

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v1.5.1...e0e605634282003ec5ebe9cc9dfc18d0556f0052))

### Enhancements made

- Add optional callback to add query params to fetches of files at runtime [#319](https://github.com/jupyterlite/cockle/pull/319) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

The following people contributed discussions, new ideas, code and documentation contributions, and review.
See [our definition of contributors](https://github-activity.readthedocs.io/en/latest/use/#how-does-this-tool-define-contributions-in-the-reports).

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2026-05-14&to=2026-05-29&type=c))

@ianthomas23 ([activity](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2026-05-14..2026-05-29&type=Issues))

## 1.5.1

This is a bug fix release to fix the use of backspace in WebAssembly commands, in particular `nano` and `vim`.

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v1.5.0...f6b4db15cfbbc7fb5bcc9295a9b3f9d0aaabec13))

### Bugs fixed

- Fix backspace in wasm commands such as nano and vim [#318](https://github.com/jupyterlite/cockle/pull/318) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

The following people contributed discussions, new ideas, code and documentation contributions, and review.
See [our definition of contributors](https://github-activity.readthedocs.io/en/latest/use/#how-does-this-tool-define-contributions-in-the-reports).

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2026-05-06&to=2026-05-14&type=c))

@ianthomas23 ([activity](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2026-05-06..2026-05-14&type=Issues))

## 1.5.0

Cockle 1.5.0 adds new commands `du` and `unset`, implements line vs character buffering on stdin, and introduces a yes/no prompt before displaying a large number of tab completion options. There are also a number of bug fixes in particular in the handling of stdin, and for the `less` and `touch` commands.

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v1.4.0...183e5816d5fac50dcc5241e41e97471d9f11c6aa))

### Enhancements made

- Add `du` command from `coreutils` [#315](https://github.com/jupyterlite/cockle/pull/315) ([@ianthomas23](https://github.com/ianthomas23))
- Validate command names on registering [#314](https://github.com/jupyterlite/cockle/pull/314) ([@ianthomas23](https://github.com/ianthomas23))
- Use performance timer [#312](https://github.com/jupyterlite/cockle/pull/312) ([@ianthomas23](https://github.com/ianthomas23))
- Implement line vs character buffering on stdin [#309](https://github.com/jupyterlite/cockle/pull/309) ([@ianthomas23](https://github.com/ianthomas23))
- Add `unset` built-in command [#292](https://github.com/jupyterlite/cockle/pull/292) ([@ianthomas23](https://github.com/ianthomas23))
- If too many tab complete options, use yes/no prompt to display them all [#213](https://github.com/jupyterlite/cockle/pull/213) ([@ianthomas23](https://github.com/ianthomas23))

### Bugs fixed

- Fix bug resending service worker heartbeat requests [#316](https://github.com/jupyterlite/cockle/pull/316) ([@ianthomas23](https://github.com/ianthomas23))
- Fix `less` reading from pipe and redirected input file [#311](https://github.com/jupyterlite/cockle/pull/311) ([@ianthomas23](https://github.com/ianthomas23))
- Always pass `TERM` env var to wasm commands [#310](https://github.com/jupyterlite/cockle/pull/310) ([@ianthomas23](https://github.com/ianthomas23))
- Correctly identify `isatty` for stdin [#307](https://github.com/jupyterlite/cockle/pull/307) ([@ianthomas23](https://github.com/ianthomas23))
- Fix `exitCode` after pipe [#304](https://github.com/jupyterlite/cockle/pull/304) ([@ianthomas23](https://github.com/ianthomas23))
- Fix `touch` exit codes and bad file descriptor [#303](https://github.com/jupyterlite/cockle/pull/303) ([@ianthomas23](https://github.com/ianthomas23))
- Avoid maximum call stack size exceeded when writing to terminal [#302](https://github.com/jupyterlite/cockle/pull/302) ([@ianthomas23](https://github.com/ianthomas23))
- Add tests for `sleep` command [#297](https://github.com/jupyterlite/cockle/pull/297) ([@ianthomas23](https://github.com/ianthomas23))

### Maintenance and upkeep improvements

- Improve some of the playwright tests [#313](https://github.com/jupyterlite/cockle/pull/313) ([@ianthomas23](https://github.com/ianthomas23))
- Implement `poll` on `IInput` [#308](https://github.com/jupyterlite/cockle/pull/308) ([@ianthomas23](https://github.com/ianthomas23))
- Bump actions/upload-pages-artifact from 4 to 5 in the actions group [#306](https://github.com/jupyterlite/cockle/pull/306) ([@ianthomas23](https://github.com/ianthomas23))
- Add tests for `uniq` command [#305](https://github.com/jupyterlite/cockle/pull/305) ([@ianthomas23](https://github.com/ianthomas23))
- Add unicode tests for js and external commands [#301](https://github.com/jupyterlite/cockle/pull/301) ([@ianthomas23](https://github.com/ianthomas23))
- Bump the actions group across 1 directory with 3 updates [#300](https://github.com/jupyterlite/cockle/pull/300) ([@ianthomas23](https://github.com/ianthomas23))
- Forward port version from v1.4.x branch [#298](https://github.com/jupyterlite/cockle/pull/298) ([@ianthomas23](https://github.com/ianthomas23))

### Documentation improvements

- Forward port changelog from v1.4.x branch to main [#296](https://github.com/jupyterlite/cockle/pull/296) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

The following people contributed discussions, new ideas, code and documentation contributions, and review.
See [our definition of contributors](https://github-activity.readthedocs.io/en/latest/use/#how-does-this-tool-define-contributions-in-the-reports).

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2026-02-27&to=2026-05-06&type=c))

@ianthomas23 ([activity](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2026-02-27..2026-05-06&type=Issues))

## 1.4.1

This is a bug fix release to fix handling of extra WebAssembly channels when deploying, and to keep arguments with wildcards if filename expansion has no matches.

### Bugs fixed

- Use comma to separate multiple channels in COCKLE_WASM_EXTRA_CHANNEL env var [#293](https://github.com/jupyterlite/cockle/pull/293) ([@ianthomas23](https://github.com/ianthomas23))
- Keep arguments with wildcards if filename expansion has no matches [#291](https://github.com/jupyterlite/cockle/pull/291) ([@ianthomas23](https://github.com/ianthomas23))

### Maintenance and upkeep improvements

- Update screenshot in README [#287](https://github.com/jupyterlite/cockle/pull/287) ([@ianthomas23](https://github.com/ianthomas23))
- Bump actions/upload-artifact from 6 to 7 in the actions group [#288](https://github.com/jupyterlite/cockle/pull/288) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

The following people contributed discussions, new ideas, code and documentation contributions, and review.
See [our definition of contributors](https://github-activity.readthedocs.io/en/latest/use/#how-does-this-tool-define-contributions-in-the-reports).

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2026-02-27&to=2026-03-16&type=c))

@ianthomas23 ([activity](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2026-02-27..2026-03-16&type=Issues))

## 1.4.0

Cockle 1.4.0 switches from using WebAssembly command packages built using Emscripten 3.1.73 to Emscripten 4.0.9 that are available on the `emscripten-forge-4x` channel. New functionality includes a new optional `cwd` argument to `IShell.IOptions` to start the shell in a specific directory, and new environment variables for `COCKLE_SHELL_ID` and `COCKLE_BROWSING_CONTEXT_ID`.

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v1.3.0...f8cda0a97853e58209d82238caaa0ee84b6e1879))

### Enhancements made

- Support setting `cwd` in `Shell` constructor `IOptions` [#286](https://github.com/jupyterlite/cockle/pull/286) ([@ianthomas23](https://github.com/ianthomas23))
- Set env vars `COCKLE_SHELL_ID` and `COCKLE_BROWSING_CONTEXT_ID` [#281](https://github.com/jupyterlite/cockle/pull/281) ([@ianthomas23](https://github.com/ianthomas23))
- Support pre-colouring of individual table item strings [#274](https://github.com/jupyterlite/cockle/pull/274) ([@ianthomas23](https://github.com/ianthomas23))
- Update to use emscripten 4.0.9 packages [#261](https://github.com/jupyterlite/cockle/pull/261) ([@ianthomas23](https://github.com/ianthomas23))

### Bugs fixed

- Apply aliases and env vars from constructor options after `cockle-config.json` [#282](https://github.com/jupyterlite/cockle/pull/282) ([@ianthomas23](https://github.com/ianthomas23))
- Use `PROXYFS` from wasm command if available [#277](https://github.com/jupyterlite/cockle/pull/277) ([@ianthomas23](https://github.com/ianthomas23))
- Fix paste into terminal command exceeding buffer size [#276](https://github.com/jupyterlite/cockle/pull/276) ([@ianthomas23](https://github.com/ianthomas23))
- Fix `stderr` redirection to file [#275](https://github.com/jupyterlite/cockle/pull/275) ([@ianthomas23](https://github.com/ianthomas23))

### Maintenance and upkeep improvements

- Fix tests for `vim` 9.2 [#285](https://github.com/jupyterlite/cockle/pull/285) ([@ianthomas23](https://github.com/ianthomas23))
- Don't run all workflows on forks [#284](https://github.com/jupyterlite/cockle/pull/284) ([@ianthomas23](https://github.com/ianthomas23))
- Support use of a local CORS proxy in demo [#283](https://github.com/jupyterlite/cockle/pull/283) ([@ianthomas23](https://github.com/ianthomas23))
- Add `git clone` test using local CORS proxy [#279](https://github.com/jupyterlite/cockle/pull/279) ([@ianthomas23](https://github.com/ianthomas23))
- Re-enable `git2cpp init` test [#278](https://github.com/jupyterlite/cockle/pull/278) ([@ianthomas23](https://github.com/ianthomas23))
- Update to `lua` 5.5.0 in tests [#273](https://github.com/jupyterlite/cockle/pull/273) ([@ianthomas23](https://github.com/ianthomas23))
- Fix dependabot label [#272](https://github.com/jupyterlite/cockle/pull/272) ([@ianthomas23](https://github.com/ianthomas23))
- Bump actions/upload-artifact from 5 to 6 in the actions group [#271](https://github.com/jupyterlite/cockle/pull/271) ([@ianthomas23](https://github.com/ianthomas23))
- Bump the actions group with 4 updates [#270](https://github.com/jupyterlite/cockle/pull/270) ([@ianthomas23](https://github.com/ianthomas23))
- Add dependabot for github actions [#269](https://github.com/jupyterlite/cockle/pull/269) ([@ianthomas23](https://github.com/ianthomas23))

### Documentation improvements

- Fix readme [#280](https://github.com/jupyterlite/cockle/pull/280) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

The following people contributed discussions, new ideas, code and documentation contributions, and review.
See [our definition of contributors](https://github-activity.readthedocs.io/en/latest/use/#how-does-this-tool-define-contributions-in-the-reports).

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2025-11-27&to=2026-02-27&type=c))

@ianthomas23 ([activity](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2025-11-27..2026-02-27&type=Issues))

## 1.3.0

Cockle 1.3.0 adds support for getting the current terminal size from external and javascript commands, and adds `IOutput.isTerminal` to check if writing to a terminal or not. There is also a fix for a significant bug handling timeouts using the service worker for stdin when running interactive commands such as `vim`.

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v1.2.0...5a3026d6f81d81fef113b5cd8aecd143ad4ba757))

### Enhancements made

- Support getting current window size from external and javascript commands [#265](https://github.com/jupyterlite/cockle/pull/265) ([@ianthomas23](https://github.com/ianthomas23))
- Support version restrictions for wasm command packages [#260](https://github.com/jupyterlite/cockle/pull/260) ([@ianthomas23](https://github.com/ianthomas23))
- Add `IOutput.isTerminal()` function [#258](https://github.com/jupyterlite/cockle/pull/258) ([@ianthomas23](https://github.com/ianthomas23))
- Combine boolean argument short names [#257](https://github.com/jupyterlite/cockle/pull/257) ([@ianthomas23](https://github.com/ianthomas23))
- Validate length of argument short and long names [#256](https://github.com/jupyterlite/cockle/pull/256) ([@ianthomas23](https://github.com/ianthomas23))

### Bugs fixed

- Fix newline at top of terminal after clear command [#268](https://github.com/jupyterlite/cockle/pull/268) ([@ianthomas23](https://github.com/ianthomas23))
- Don't update env at end of wasm command [#267](https://github.com/jupyterlite/cockle/pull/267) ([@ianthomas23](https://github.com/ianthomas23))
- Correctly handle infinite poll timeout in service worker IO [#263](https://github.com/jupyterlite/cockle/pull/263) ([@ianthomas23](https://github.com/ianthomas23))

### Maintenance and upkeep improvements

- Enforce type imports [#266](https://github.com/jupyterlite/cockle/pull/266) ([@ianthomas23](https://github.com/ianthomas23))
- Refactor SharedArrayBuffer stdin [#264](https://github.com/jupyterlite/cockle/pull/264) ([@ianthomas23](https://github.com/ianthomas23))
- Correctly setup tests for stdin via service worker [#262](https://github.com/jupyterlite/cockle/pull/262) ([@ianthomas23](https://github.com/ianthomas23))
- Remove unneeded .nojekyll file [#259](https://github.com/jupyterlite/cockle/pull/259) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2025-10-15&to=2025-11-27&type=c))

[@ianthomas23](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2025-10-15..2025-11-27&type=Issues)

## 1.2.0

Cockle 1.2.0 is a minor release adding support for changing termios settings in external commands (running in main UI thread) and javascript commands (running in cockle WebWorker), some improvements to tab completion using `Argument` classes, and a new environment variables `COCKLE_DARK_MODE` so that external/javascript commands can use colours based on whether the attached terminal is in dark or light mode.

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v1.1.0...2795c7e57ecd59220bf6065f63efcfea6c138a75))

### Enhancements made

- Support changing termios settings in TypeScript external commands [#254](https://github.com/jupyterlite/cockle/pull/254) ([@ianthomas23](https://github.com/ianthomas23))
- Support changing termios settings in JavaScript commands [#253](https://github.com/jupyterlite/cockle/pull/253) ([@ianthomas23](https://github.com/ianthomas23))
- Allow `PositionalArguments` to return `pathType` as well as possible matches [#252](https://github.com/jupyterlite/cockle/pull/252) ([@ianthomas23](https://github.com/ianthomas23))
- Add `shellId` to all run and tab complete `Context` classes [#251](https://github.com/jupyterlite/cockle/pull/251) ([@ianthomas23](https://github.com/ianthomas23))
- Use env var COCKLE_DARK_MODE to record if dark mode or not [#250](https://github.com/jupyterlite/cockle/pull/250) ([@ianthomas23](https://github.com/ianthomas23))
- Account for previous flags in tab completion possibles callback [#249](https://github.com/jupyterlite/cockle/pull/249) ([@ianthomas23](https://github.com/ianthomas23))

### Bugs fixed

- Correct handling of multiple adjacent newlines [#255](https://github.com/jupyterlite/cockle/pull/255) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2025-09-25&to=2025-10-15&type=c))

[@ianthomas23](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2025-09-25..2025-10-15&type=Issues)

## 1.1.0

Cockle 1.1.0 adds enhancements to the `cockle-config` command, help for built-in commands, and tab completion, and fixes a bug in filename tab completion. `git2cpp` has been added to the test suite and demo deployment as it has started to become useful; further enhancements to `git2cpp` will follow.

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v1.0.0...545a3c1515fa7970b92b9e5acd54e9e0e3b59def))

### Enhancements made

- Add `git2cpp` to demo and tests [#246](https://github.com/jupyterlite/cockle/pull/246) ([@ianthomas23](https://github.com/ianthomas23))
- Support tab completion of the last of multiple commands [#245](https://github.com/jupyterlite/cockle/pull/245) ([@ianthomas23](https://github.com/ianthomas23))
- Support filtering by command type in `cockle-config command` [#244](https://github.com/jupyterlite/cockle/pull/244) ([@ianthomas23](https://github.com/ianthomas23))
- Show both short and long name options for builtin command help [#243](https://github.com/jupyterlite/cockle/pull/243) ([@ianthomas23](https://github.com/ianthomas23))
- Make PositionalArguments.possibles async [#242](https://github.com/jupyterlite/cockle/pull/242) ([@ianthomas23](https://github.com/ianthomas23))

### Bugs fixed

- Fix tab complete at dot in filename [#248](https://github.com/jupyterlite/cockle/pull/248) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2025-08-11&to=2025-09-25&type=c))

[@ianthomas23](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2025-08-11..2025-09-25&type=Issues)

## 1.0.0

This is a major release introducing support for tab completion in built-in, external and javascript commands via `CommandArguments` classes. There are also new built-in commands `false`, `true`, `help` and `which`.

The changes in external commands, command contexts and command argument classes are backwards incompatible, hence the major version bump.

Thanks to new contributors @martinRenou and @nakul-py.

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v0.1.3...6604492ecb2f804b3ccb5b6360dc12def6f68c24))

### Enhancements made

- Support pasting of multiple characters to the command line [#240](https://github.com/jupyterlite/cockle/pull/240) ([@ianthomas23](https://github.com/ianthomas23))
- Use `Arguments.tabComplete` for builtin commands [#238](https://github.com/jupyterlite/cockle/pull/238) ([@ianthomas23](https://github.com/ianthomas23))
- Expose `IShell.exitCode()` and use in exit code tests [#237](https://github.com/jupyterlite/cockle/pull/237) ([@ianthomas23](https://github.com/ianthomas23))
- Adding `help` for builtin commands [#236](https://github.com/jupyterlite/cockle/pull/236) ([@nakul-py](https://github.com/nakul-py))
- Rename `IExternalContext` as `IExternalRunContext` [#233](https://github.com/jupyterlite/cockle/pull/233) ([@ianthomas23](https://github.com/ianthomas23))
- Pass optional dark/light mode boolean to `IShell.themeChange` [#232](https://github.com/jupyterlite/cockle/pull/232) ([@ianthomas23](https://github.com/ianthomas23))
- Rename `Options` classes to `Arguments` [#231](https://github.com/jupyterlite/cockle/pull/231) ([@ianthomas23](https://github.com/ianthomas23))
- Implement `true` and `false` commands [#229](https://github.com/jupyterlite/cockle/pull/229) ([@martinRenou](https://github.com/martinRenou))
- Implement `which` command [#228](https://github.com/jupyterlite/cockle/pull/228) ([@martinRenou](https://github.com/martinRenou))
- Add tab completion for external commands [#227](https://github.com/jupyterlite/cockle/pull/227) ([@ianthomas23](https://github.com/ianthomas23))
- Add tab completion via `Options` classes in `JavaScriptCommands` [#226](https://github.com/jupyterlite/cockle/pull/226) ([@ianthomas23](https://github.com/ianthomas23))

### Bugs fixed

- Fix display of help for some builtin commands [#235](https://github.com/jupyterlite/cockle/pull/235) ([@ianthomas23](https://github.com/ianthomas23))

### Maintenance and upkeep improvements

- Update `demo.png` for 1.0.0 release [#241](https://github.com/jupyterlite/cockle/pull/241) ([@ianthomas23](https://github.com/ianthomas23))
- Sort imports and add `src/commands/index.ts` [#239](https://github.com/jupyterlite/cockle/pull/239) ([@ianthomas23](https://github.com/ianthomas23))
- List all playwright tests, even if they all pass [#230](https://github.com/jupyterlite/cockle/pull/230) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2025-07-21&to=2025-08-11&type=c))

[@ianthomas23](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2025-07-21..2025-08-11&type=Issues) | [@martinRenou](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3AmartinRenou+updated%3A2025-07-21..2025-08-11&type=Issues) | [@nakul-py](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Anakul-py+updated%3A2025-07-21..2025-08-11&type=Issues)

## 0.1.3

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v0.1.2...f8a4f57d35582fecdc95ba583b025a0f48e18097))

### Enhancements made

- Perform tab completion in `Options` classes [#225](https://github.com/jupyterlite/cockle/pull/225) ([@ianthomas23](https://github.com/ianthomas23))
- Cache `FS.stat` information during tab completion [#224](https://github.com/jupyterlite/cockle/pull/224) ([@ianthomas23](https://github.com/ianthomas23))
- Add framework to support tab completion for built-in commands [#222](https://github.com/jupyterlite/cockle/pull/222) ([@ianthomas23](https://github.com/ianthomas23))
- Improve tab completion of file and directory names [#221](https://github.com/jupyterlite/cockle/pull/221) ([@ianthomas23](https://github.com/ianthomas23))
- Make `IExternalOutput` compatible with `IOutput` [#220](https://github.com/jupyterlite/cockle/pull/220) ([@ianthomas23](https://github.com/ianthomas23))
- Pass command name in IContext rather than as separate argument to run() [#219](https://github.com/jupyterlite/cockle/pull/219) ([@ianthomas23](https://github.com/ianthomas23))
- Support setting environment variables in cockle-config-in.json [#212](https://github.com/jupyterlite/cockle/pull/212) ([@ianthomas23](https://github.com/ianthomas23))
- Make tab completion more modular [#210](https://github.com/jupyterlite/cockle/pull/210) ([@ianthomas23](https://github.com/ianthomas23))
- Move tab completion to separate class [#209](https://github.com/jupyterlite/cockle/pull/209) ([@ianthomas23](https://github.com/ianthomas23))
- Support subcommand options [#207](https://github.com/jupyterlite/cockle/pull/207) ([@ianthomas23](https://github.com/ianthomas23))
- Add TrailingPathsOption [#206](https://github.com/jupyterlite/cockle/pull/206) ([@ianthomas23](https://github.com/ianthomas23))

### Bugs fixed

- Correctly identify when writing to tty [#217](https://github.com/jupyterlite/cockle/pull/217) ([@ianthomas23](https://github.com/ianthomas23))
- Disable buffered IO before switching it [#208](https://github.com/jupyterlite/cockle/pull/208) ([@ianthomas23](https://github.com/ianthomas23))
- Avoid multiple concurrent theme change handlers [#205](https://github.com/jupyterlite/cockle/pull/205) ([@ianthomas23](https://github.com/ianthomas23))

### Maintenance and upkeep improvements

- Update lua to 5.4.8 [#218](https://github.com/jupyterlite/cockle/pull/218) ([@ianthomas23](https://github.com/ianthomas23))
- Add file read and write tests to WebAssembly and JavaScript commands [#216](https://github.com/jupyterlite/cockle/pull/216) ([@ianthomas23](https://github.com/ianthomas23))
- Comprehensive testing of JavaScriptCommand [#215](https://github.com/jupyterlite/cockle/pull/215) ([@ianthomas23](https://github.com/ianthomas23))
- Comprehensive testing of locally-built wasm command [#214](https://github.com/jupyterlite/cockle/pull/214) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2025-06-26&to=2025-07-21&type=c))

[@ianthomas23](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2025-06-26..2025-07-21&type=Issues)

## 0.1.2

This release adds support for the `less` command (with some significant limitations), various enhancements to external commands (TypeScript commands that run in the main UI thread), and initial support to determine the terminal background color to identify dark mode.

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v0.1.1...38c4a1992a48bf4208532ff51f66c033173b9767))

### Enhancements made

- Increase theme change timeout to 100 ms [#203](https://github.com/jupyterlite/cockle/pull/203) ([@ianthomas23](https://github.com/ianthomas23))
- Use termios raw mode to get terminal background color [#202](https://github.com/jupyterlite/cockle/pull/202) ([@ianthomas23](https://github.com/ianthomas23))
- Use termios ONOCR instead of allowAdjacentNewline [#201](https://github.com/jupyterlite/cockle/pull/201) ([@ianthomas23](https://github.com/ianthomas23))
- Check if terminal is dark or light mode [#200](https://github.com/jupyterlite/cockle/pull/200) ([@ianthomas23](https://github.com/ianthomas23))
- Table layout API [#199](https://github.com/jupyterlite/cockle/pull/199) ([@ianthomas23](https://github.com/ianthomas23))
- Support multiple extra channels via `COCKLE_WASM_EXTRA_CHANNEL` [#198](https://github.com/jupyterlite/cockle/pull/198) ([@ianthomas23](https://github.com/ianthomas23))
- Improved `ExternalEnvironment` [#197](https://github.com/jupyterlite/cockle/pull/197) ([@ianthomas23](https://github.com/ianthomas23))
- Setting aliases and env vars via Shell constructor [#196](https://github.com/jupyterlite/cockle/pull/196) ([@ianthomas23](https://github.com/ianthomas23))
- Register external commands in Shell constructor only [#195](https://github.com/jupyterlite/cockle/pull/195) ([@ianthomas23](https://github.com/ianthomas23))
- Support 24-bit RGB foreground and background color in TS/JS commands [#194](https://github.com/jupyterlite/cockle/pull/194) ([@ianthomas23](https://github.com/ianthomas23))
- Add `less` WebAssembly command [#191](https://github.com/jupyterlite/cockle/pull/191) ([@ianthomas23](https://github.com/ianthomas23))
- Implement stdin for external commands [#189](https://github.com/jupyterlite/cockle/pull/189) ([@ianthomas23](https://github.com/ianthomas23))

### Maintenance and upkeep improvements

- Add tests for `nano` and `vim` editors [#190](https://github.com/jupyterlite/cockle/pull/190) ([@ianthomas23](https://github.com/ianthomas23))

### Documentation improvements

- Remove stale changelog entries for pre-releases [#204](https://github.com/jupyterlite/cockle/pull/204) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2025-06-06&to=2025-06-26&type=c))

[@ianthomas23](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2025-06-06..2025-06-26&type=Issues)

## 0.1.1

This is a bug fix release to fix bugs in URLs and the use of ServiceWorker for `stdin`.

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v0.1.0...d85122898fee1fd7ec69ed1dae85b522132d75e9))

### Enhancements made

- Add git2cpp to demo [#185](https://github.com/jupyterlite/cockle/pull/185) ([@ianthomas23](https://github.com/ianthomas23))

### Bugs fixed

- Fix handling of timeout when vim uses service worker for stdin [#188](https://github.com/jupyterlite/cockle/pull/188) ([@ianthomas23](https://github.com/ianthomas23))
- Join URLs correctly with a single slash between baseUrl and path [#187](https://github.com/jupyterlite/cockle/pull/187) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2025-06-04&to=2025-06-06&type=c))

[@ianthomas23](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2025-06-04..2025-06-06&type=Issues)

## 0.1.0

This release adds support for using a ServiceWorker to provide `stdin` whilst commands are running, as an alternative to the existing SharedArrayBuffer implementation. If running in the [terminal](https://github.com/jupyterlite/terminal) the ServiceWorker is provided by JupyterLite, alternatively the ServiceWorker implementation provided here can be used instead as shown in the `demo`. Use of a ServiceWorker means it is no longer necessary to serve `cockle` using cross-origin headers.

If served with cross-origin headers both the SharedArrayBuffer and ServiceWorker `stdin` implementations will be available, with SharedArrayBuffer used by default. The user can switch between them at runtime using the shell command `cockle-config -s`.

This release also adds experimental support for two new classes of command:

- JavaScript command: runs in the WebWorker but the implementation is pure JavaScript, it does not include compiled WebAssembly.
- External command: runs in the main UI thread, intended to access JupyterLite internals.

Both of these are more limited than WebAssembly commands, and are labelled experimental as their APIs will definitely change.

([Full Changelog](https://github.com/jupyterlite/cockle/compare/7050e0a96...4b9d69880c68a2c8267c41283aa09415692451a1))

### Enhancements made

- Use `IOptions` when `registerExternalCommand` [#183](https://github.com/jupyterlite/cockle/pull/183) ([@ianthomas23](https://github.com/ianthomas23))
- Include command name in `IExternalContext` and `IJavaScriptContext` [#181](https://github.com/jupyterlite/cockle/pull/181) ([@ianthomas23](https://github.com/ianthomas23))
- Terminal service worker support [#180](https://github.com/jupyterlite/cockle/pull/180) ([@ianthomas23](https://github.com/ianthomas23))
- Add experimental support for external commands [#178](https://github.com/jupyterlite/cockle/pull/178) ([@ianthomas23](https://github.com/ianthomas23))
- Keep a permanent IContext in ShellImpl, don't recreate for each command run [#175](https://github.com/jupyterlite/cockle/pull/175) ([@ianthomas23](https://github.com/ianthomas23))
- Support use of ServiceWorker for synchronous stdin [#174](https://github.com/jupyterlite/cockle/pull/174) ([@ianthomas23](https://github.com/ianthomas23))
- Rename input options shellId and baseUrl [#173](https://github.com/jupyterlite/cockle/pull/173) ([@ianthomas23](https://github.com/ianthomas23))
- Shell id, and stored in static ShellManager [#172](https://github.com/jupyterlite/cockle/pull/172) ([@ianthomas23](https://github.com/ianthomas23))

### Maintenance and upkeep improvements

- Prepare for v0.1.0 release [#184](https://github.com/jupyterlite/cockle/pull/184) ([@ianthomas23](https://github.com/ianthomas23))
- Deploy on github pages [#182](https://github.com/jupyterlite/cockle/pull/182) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2025-04-22&to=2025-06-04&type=c))

[@ianthomas23](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2025-04-22..2025-06-04&type=Issues)

## 0.0.19

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v0.0.18...9ace79232f4aada96475a6b87336d5665ba0fc20))

### Enhancements made

- Add optional `browsingContextId` to `IShell.IOptions` and `IDriveFSOptions` [#171](https://github.com/jupyterlite/cockle/pull/171) ([@ianthomas23](https://github.com/ianthomas23))
- Negative timeout passed to `poll()` means infinite timeout [#170](https://github.com/jupyterlite/cockle/pull/170) ([@ianthomas23](https://github.com/ianthomas23))
- Support async read from stdin in JavaScript commands [#169](https://github.com/jupyterlite/cockle/pull/169) ([@ianthomas23](https://github.com/ianthomas23))
- Add command information to `cockle-config` [#166](https://github.com/jupyterlite/cockle/pull/166) ([@ianthomas23](https://github.com/ianthomas23))
- Refactor SharedArrayBuffer buffered IO [#164](https://github.com/jupyterlite/cockle/pull/164) ([@ianthomas23](https://github.com/ianthomas23))
- Output via postMessage rather than SharedArrayBuffer [#163](https://github.com/jupyterlite/cockle/pull/163) ([@ianthomas23](https://github.com/ianthomas23))

### Maintenance and upkeep improvements

- Remove micromamba pin in CI [#168](https://github.com/jupyterlite/cockle/pull/168) ([@ianthomas23](https://github.com/ianthomas23))
- Add unit tests alongside existing integration tests [#167](https://github.com/jupyterlite/cockle/pull/167) ([@ianthomas23](https://github.com/ianthomas23))
- Add tests for built-in command Options [#165](https://github.com/jupyterlite/cockle/pull/165) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2025-03-12&to=2025-04-22&type=c))

[@ianthomas23](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2025-03-12..2025-04-22&type=Issues)

## 0.0.18

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v0.0.17...60c9aae1e63c57eef610c7c589e9bcd47817a502))

### Bugs fixed

- Revert some emscripten type changes [#162](https://github.com/jupyterlite/cockle/pull/162) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2025-03-12&to=2025-03-12&type=c))

[@ianthomas23](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2025-03-12..2025-03-12&type=Issues)

## 0.0.17

This release adds support for the WebAssembly commands `nano` and `sed`, and preliminary support for JavaScript commands.

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v0.0.16...b2ab16d7b3f715d609fcbe396392aec98d668d01))

### Enhancements made

- Build JavaScript commands for testing using rollup [#161](https://github.com/jupyterlite/cockle/pull/161) ([@ianthomas23](https://github.com/ianthomas23))
- Add sideEffects config to package.json [#160](https://github.com/jupyterlite/cockle/pull/160) ([@ianthomas23](https://github.com/ianthomas23))
- Support returning all buffered characters in stdin read function [#159](https://github.com/jupyterlite/cockle/pull/159) ([@ianthomas23](https://github.com/ianthomas23))
- Use maxChars when reading input from wasm command [#156](https://github.com/jupyterlite/cockle/pull/156) ([@ianthomas23](https://github.com/ianthomas23))
- Set an initial size for terminal in tests [#154](https://github.com/jupyterlite/cockle/pull/154) ([@ianthomas23](https://github.com/ianthomas23))
- Add support for nano editor [#153](https://github.com/jupyterlite/cockle/pull/153) ([@ianthomas23](https://github.com/ianthomas23))
- Support WebAssembly source map files [#150](https://github.com/jupyterlite/cockle/pull/150) ([@ianthomas23](https://github.com/ianthomas23))
- Use input read() function rather than get_char() to read multiple characters at a time [#147](https://github.com/jupyterlite/cockle/pull/147) ([@ianthomas23](https://github.com/ianthomas23))
- Support dynamic loading of JavaScript commands [#146](https://github.com/jupyterlite/cockle/pull/146) ([@ianthomas23](https://github.com/ianthomas23))
- Add new command `sed`, always available [#144](https://github.com/jupyterlite/cockle/pull/144) ([@ianthomas23](https://github.com/ianthomas23))
- Add tee command [#143](https://github.com/jupyterlite/cockle/pull/143) ([@ianthomas23](https://github.com/ianthomas23))
- Use TypeScript type definitions for WebAssembly modules [#140](https://github.com/jupyterlite/cockle/pull/140) ([@ianthomas23](https://github.com/ianthomas23))
- Print micromamba version used to deploy [#138](https://github.com/jupyterlite/cockle/pull/138) ([@ianthomas23](https://github.com/ianthomas23))
- Refactor wasm loading and running to make more generic [#137](https://github.com/jupyterlite/cockle/pull/137) ([@ianthomas23](https://github.com/ianthomas23))

### Bugs fixed

- Remove extraneous newline when closing vim or nano [#158](https://github.com/jupyterlite/cockle/pull/158) ([@ianthomas23](https://github.com/ianthomas23))
- Stop download notification if fail to importScripts [#139](https://github.com/jupyterlite/cockle/pull/139) ([@ianthomas23](https://github.com/ianthomas23))

### Maintenance and upkeep improvements

- Reuse common key definitions in in-browser tests [#155](https://github.com/jupyterlite/cockle/pull/155) ([@ianthomas23](https://github.com/ianthomas23))
- Add vim test using multi-char escape sequences (arrow keys) [#151](https://github.com/jupyterlite/cockle/pull/151) ([@ianthomas23](https://github.com/ianthomas23))
- Simplify syntax of Options argument parsing [#141](https://github.com/jupyterlite/cockle/pull/141) ([@ianthomas23](https://github.com/ianthomas23))
- Use interface IContext instead of class Context [#136](https://github.com/jupyterlite/cockle/pull/136) ([@ianthomas23](https://github.com/ianthomas23))
- Move mountpoint to IFileSystem [#135](https://github.com/jupyterlite/cockle/pull/135) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2025-02-18&to=2025-03-12&type=c))

[@ianthomas23](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2025-02-18..2025-03-12&type=Issues)

## 0.0.16

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v0.0.15...d57db66a05507ed26983764309d6c75584062632))

### Enhancements made

- Use switch statements instead of nested if-else [#134](https://github.com/jupyterlite/cockle/pull/134) ([@ianthomas23](https://github.com/ianthomas23))
- Remove JupyterLite dependencies [#133](https://github.com/jupyterlite/cockle/pull/133) ([@ianthomas23](https://github.com/ianthomas23))

### Bugs fixed

- Use ready promise before starting shell [#132](https://github.com/jupyterlite/cockle/pull/132) ([@ianthomas23](https://github.com/ianthomas23))

### Documentation improvements

- Update screenshot in README [#120](https://github.com/jupyterlite/cockle/pull/120) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2025-02-05&to=2025-02-18&type=c))

[@ianthomas23](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2025-02-05..2025-02-18&type=Issues)

## 0.0.15

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v0.0.14...0c68d554a20e4ca793245566fb2a8924614d70a1))

### Bugs fixed

- Use service worker based DriveFS [#107](https://github.com/jupyterlite/cockle/pull/107) ([@ianthomas23](https://github.com/ianthomas23))

### Maintenance and upkeep improvements

- Add deepmerge-ts to dependencies [#104](https://github.com/jupyterlite/cockle/pull/104) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2025-02-04&to=2025-02-05&type=c))

[@ianthomas23](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2025-02-04..2025-02-05&type=Issues)

## 0.0.14

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v0.0.13...124730bc4d052625a02a34ea78b921dedefb206a))

### Enhancements made

- Provide visual feedback when downloading wasm modules [#103](https://github.com/jupyterlite/cockle/pull/103) ([@ianthomas23](https://github.com/ianthomas23))
- Log termios changes to console [#101](https://github.com/jupyterlite/cockle/pull/101) ([@ianthomas23](https://github.com/ianthomas23))
- Support aliases in cockle-config.json [#100](https://github.com/jupyterlite/cockle/pull/100) ([@ianthomas23](https://github.com/ianthomas23))
- Improve config JSON file format [#99](https://github.com/jupyterlite/cockle/pull/99) ([@ianthomas23](https://github.com/ianthomas23))
- Use separate directories for wasm command packages [#98](https://github.com/jupyterlite/cockle/pull/98) ([@ianthomas23](https://github.com/ianthomas23))
- Build wasm-util using emsdk 3.1.73 [#96](https://github.com/jupyterlite/cockle/pull/96) ([@ianthomas23](https://github.com/ianthomas23))
- Add emscripten-forge-dev channel [#95](https://github.com/jupyterlite/cockle/pull/95) ([@ianthomas23](https://github.com/ianthomas23))
- Handle onExit callback from wasm to set exit code [#94](https://github.com/jupyterlite/cockle/pull/94) ([@ianthomas23](https://github.com/ianthomas23))
- Display wasm module cache status in cockle-config [#92](https://github.com/jupyterlite/cockle/pull/92) ([@ianthomas23](https://github.com/ianthomas23))

### Maintenance and upkeep improvements

- Remove use of default emscripten-forge channel [#102](https://github.com/jupyterlite/cockle/pull/102) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2025-01-06&to=2025-02-04&type=c))

[@ianthomas23](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2025-01-06..2025-02-04&type=Issues)

## 0.0.13

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v0.0.12...1ac07c19492547e5b5769c11f103aa79ff465e98))

### Enhancements made

- Make external IOutputCallback synchronous [#90](https://github.com/jupyterlite/cockle/pull/90) ([@ianthomas23](https://github.com/ianthomas23))
- Build local-cmd in wasm-util [#88](https://github.com/jupyterlite/cockle/pull/88) ([@ianthomas23](https://github.com/ianthomas23))

### Bugs fixed

- Fix blocking writes by correctly handling Atomics.waitAsync returns [#91](https://github.com/jupyterlite/cockle/pull/91) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2024-12-13&to=2025-01-06&type=c))

[@ianthomas23](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2024-12-13..2025-01-06&type=Issues)

## 0.0.12

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v0.0.11...e7c7ec3ee256595d13ab4a26e5c18a957bc9a1e8))

### Enhancements made

- Support unicode output from commands [#87](https://github.com/jupyterlite/cockle/pull/87) ([@ianthomas23](https://github.com/ianthomas23))
- Add support for vim [#86](https://github.com/jupyterlite/cockle/pull/86) ([@ianthomas23](https://github.com/ianthomas23))
- Convert ~ to HOME in local package config [#85](https://github.com/jupyterlite/cockle/pull/85) ([@ianthomas23](https://github.com/ianthomas23))
- Move stdin echoing to BufferedIO [#84](https://github.com/jupyterlite/cockle/pull/84) ([@ianthomas23](https://github.com/ianthomas23))
- Add basic termios support [#83](https://github.com/jupyterlite/cockle/pull/83) ([@ianthomas23](https://github.com/ianthomas23))
- Remove some missed async flush calls [#82](https://github.com/jupyterlite/cockle/pull/82) ([@ianthomas23](https://github.com/ianthomas23))
- Add MockTerminalOutput.textAndClear function [#81](https://github.com/jupyterlite/cockle/pull/81) ([@ianthomas23](https://github.com/ianthomas23))
- Support multi-character inputs (escape sequences) whilst command running [#80](https://github.com/jupyterlite/cockle/pull/80) ([@ianthomas23](https://github.com/ianthomas23))
- Add COCKLE_WASM_EXTRA_CHANNEL env var to get wasm command packages from an extra channel [#79](https://github.com/jupyterlite/cockle/pull/79) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2024-11-29&to=2024-12-13&type=c))

[@ianthomas23](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2024-11-29..2024-12-13&type=Issues)

## 0.0.11

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v0.0.10...d473de0953b751083e50cfb7177473a76602ac06))

### Enhancements made

- Use xtermjs onData rather than onKey [#78](https://github.com/jupyterlite/cockle/pull/78) ([@ianthomas23](https://github.com/ianthomas23))
- Always use buffered output via SharedArrayBuffer [#77](https://github.com/jupyterlite/cockle/pull/77) ([@ianthomas23](https://github.com/ianthomas23))
- Support wasm commands from a local directory as well as emscripten-forge [#73](https://github.com/jupyterlite/cockle/pull/73) ([@ianthomas23](https://github.com/ianthomas23))
- Check and recreate cockle_wasm_env if it does not contain all required packages [#72](https://github.com/jupyterlite/cockle/pull/72) ([@ianthomas23](https://github.com/ianthomas23))
- Separate external and internal defs [#70](https://github.com/jupyterlite/cockle/pull/70) ([@ianthomas23](https://github.com/ianthomas23))
- Add tests for cp and mv [#68](https://github.com/jupyterlite/cockle/pull/68) ([@ianthomas23](https://github.com/ianthomas23))
- Support filename expansion of \* and ? [#67](https://github.com/jupyterlite/cockle/pull/67) ([@ianthomas23](https://github.com/ianthomas23))
- Add Shell.dispose and new exit command [#66](https://github.com/jupyterlite/cockle/pull/66) ([@ianthomas23](https://github.com/ianthomas23))

### Bugs fixed

- Support local_directory wasm install in JupyterLite Terminal [#76](https://github.com/jupyterlite/cockle/pull/76) ([@ianthomas23](https://github.com/ianthomas23))

### Maintenance and upkeep improvements

- Be more tolerant of how micromamba is installed [#75](https://github.com/jupyterlite/cockle/pull/75) ([@ianthomas23](https://github.com/ianthomas23))
- Ensure function names are camelCase [#69](https://github.com/jupyterlite/cockle/pull/69) ([@ianthomas23](https://github.com/ianthomas23))
- Run end-to-end tests on macos as well as ubuntu [#65](https://github.com/jupyterlite/cockle/pull/65) ([@ianthomas23](https://github.com/ianthomas23))
- Add playwright visual test using demo [#64](https://github.com/jupyterlite/cockle/pull/64) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2024-10-23&to=2024-11-29&type=c))

[@ianthomas23](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2024-10-23..2024-11-29&type=Issues)

## 0.0.10

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v0.0.9...c0e5440f4fb4963c2cd433b07f9936c42097beeb))

### Enhancements made

- Validate JSON config files [#63](https://github.com/jupyterlite/cockle/pull/63) ([@ianthomas23](https://github.com/ianthomas23))
- Show wasm package info in cockle-config command [#62](https://github.com/jupyterlite/cockle/pull/62) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2024-10-07&to=2024-10-23&type=c))

[@ianthomas23](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2024-10-07..2024-10-23&type=Issues)

## 0.0.9

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v0.0.8...b981d692a28755b1c9329a65206c9f2ef3139b42))

### Enhancements made

- Obtain wasm packages from emscripten-forge when building deployment [#61](https://github.com/jupyterlite/cockle/pull/61) ([@ianthomas23](https://github.com/ianthomas23))
- Add new cockle-config command that prints cockle version [#60](https://github.com/jupyterlite/cockle/pull/60) ([@ianthomas23](https://github.com/ianthomas23))

### Bugs fixed

- Prevent use of color in command output to file [#59](https://github.com/jupyterlite/cockle/pull/59) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2024-09-11&to=2024-10-07&type=c))

[@ianthomas23](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2024-09-11..2024-10-07&type=Issues)

## 0.0.8

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v0.0.7...c226ca913081827957862d27697b3c122ecafb0e))

### Enhancements made

- Prebuild worker bundle and import WASM files from same directory as JS wrappers [#57](https://github.com/jupyterlite/cockle/pull/57) ([@ianthomas23](https://github.com/ianthomas23))
- Add lua WASM command [#56](https://github.com/jupyterlite/cockle/pull/56) ([@ianthomas23](https://github.com/ianthomas23))
- Echo buffered stdin (whilst running a command) back to stdout [#52](https://github.com/jupyterlite/cockle/pull/52) ([@ianthomas23](https://github.com/ianthomas23))
- Standardise linefeed/newline handling [#51](https://github.com/jupyterlite/cockle/pull/51) ([@ianthomas23](https://github.com/ianthomas23))

### Bugs fixed

- Ignore touch bad file descriptor, but still have incorrect exit code [#53](https://github.com/jupyterlite/cockle/pull/53) ([@ianthomas23](https://github.com/ianthomas23))
- Support repeat use of BufferedStdin [#49](https://github.com/jupyterlite/cockle/pull/49) ([@ianthomas23](https://github.com/ianthomas23))

### Maintenance and upkeep improvements

- Remove @jupyterlab/services as a dependency [#54](https://github.com/jupyterlite/cockle/pull/54) ([@ianthomas23](https://github.com/ianthomas23))
- Update to jupyterlab 7.2.5 and jupyterlite 0.4.1 [#47](https://github.com/jupyterlite/cockle/pull/47) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2024-08-19&to=2024-09-11&type=c))

[@ianthomas23](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2024-08-19..2024-09-11&type=Issues)

## 0.0.7

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v0.0.6...e6f58e3778e92e0bd77aef40c7ae8b18b3346be0))

### Maintenance and upkeep improvements

- Fix packaging of wasm files [#46](https://github.com/jupyterlite/cockle/pull/46) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2024-08-19&to=2024-08-19&type=c))

[@ianthomas23](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2024-08-19..2024-08-19&type=Issues)

## 0.0.6

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v0.0.5...1fac256426fd3e98835e7e2132c1534b5487b939))

### Enhancements made

- Support separate WASM/JS files and remove use of callMain [#44](https://github.com/jupyterlite/cockle/pull/44) ([@ianthomas23](https://github.com/ianthomas23))
- Add browser-based interactive demo [#43](https://github.com/jupyterlite/cockle/pull/43) ([@ianthomas23](https://github.com/ianthomas23))
- Load WASM/JS modules dynamically using importScripts [#40](https://github.com/jupyterlite/cockle/pull/40) ([@ianthomas23](https://github.com/ianthomas23))
- Use WebWorker [#38](https://github.com/jupyterlite/cockle/pull/38) ([@ianthomas23](https://github.com/ianthomas23))
- Obtain WASM/JS files from emscripten-forge [#37](https://github.com/jupyterlite/cockle/pull/37) ([@ianthomas23](https://github.com/ianthomas23))
- Add clear built-in command [#36](https://github.com/jupyterlite/cockle/pull/36) ([@ianthomas23](https://github.com/ianthomas23))
- Support command-line editing [#35](https://github.com/jupyterlite/cockle/pull/35) ([@ianthomas23](https://github.com/ianthomas23))
- Separate module for ANSI escape sequences [#34](https://github.com/jupyterlite/cockle/pull/34) ([@ianthomas23](https://github.com/ianthomas23))
- Add export command [#33](https://github.com/jupyterlite/cockle/pull/33) ([@ianthomas23](https://github.com/ianthomas23))
- Tab complete file and directory names [#32](https://github.com/jupyterlite/cockle/pull/32) ([@ianthomas23](https://github.com/ianthomas23))
- Add options/flags for built-in commands [#31](https://github.com/jupyterlite/cockle/pull/31) ([@ianthomas23](https://github.com/ianthomas23))
- Return exit codes from commands and set $? [#30](https://github.com/jupyterlite/cockle/pull/30) ([@ianthomas23](https://github.com/ianthomas23))
- Use separate TerminalOutput for stderr [#28](https://github.com/jupyterlite/cockle/pull/28) ([@ianthomas23](https://github.com/ianthomas23))
- Improvements to command/alias tab completion [#27](https://github.com/jupyterlite/cockle/pull/27) ([@ianthomas23](https://github.com/ianthomas23))
- Support quotes in command line [#26](https://github.com/jupyterlite/cockle/pull/26) ([@ianthomas23](https://github.com/ianthomas23))

### Maintenance and upkeep improvements

- Pre-install micromamba in release actions [#45](https://github.com/jupyterlite/cockle/pull/45) ([@ianthomas23](https://github.com/ianthomas23))
- Update releaser artifact name [#39](https://github.com/jupyterlite/cockle/pull/39) ([@jtpio](https://github.com/jtpio))
- Use playwright and rspack for testing [#29](https://github.com/jupyterlite/cockle/pull/29) ([@ianthomas23](https://github.com/ianthomas23))
- Add linting [#24](https://github.com/jupyterlite/cockle/pull/24) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2024-07-22&to=2024-08-19&type=c))

[@ianthomas23](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2024-07-22..2024-08-19&type=Issues) | [@jtpio](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Ajtpio+updated%3A2024-07-22..2024-08-19&type=Issues)

## 0.0.5

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v0.0.4...77129154f8963528fdd7254e835002be04c10865))

### Enhancements made

- Add buffered stdin to accept terminal input whilst WASM commands running [#23](https://github.com/jupyterlite/cockle/pull/23) ([@ianthomas23](https://github.com/ianthomas23))
- Support coloured output for ls and grep commands [#22](https://github.com/jupyterlite/cockle/pull/22) ([@ianthomas23](https://github.com/ianthomas23))
- Add support for aliases [#21](https://github.com/jupyterlite/cockle/pull/21) ([@ianthomas23](https://github.com/ianthomas23))
- History maxSize and ignore duplicates and leading whitespace [#20](https://github.com/jupyterlite/cockle/pull/20) ([@ianthomas23](https://github.com/ianthomas23))
- Support terminal handling of columns [#19](https://github.com/jupyterlite/cockle/pull/19) ([@ianthomas23](https://github.com/ianthomas23))
- Add storage of command history [#15](https://github.com/jupyterlite/cockle/pull/15) ([@ianthomas23](https://github.com/ianthomas23))
- Implement pipes [#14](https://github.com/jupyterlite/cockle/pull/14) ([@ianthomas23](https://github.com/ianthomas23))
- Check WASM module properties exist before using [#13](https://github.com/jupyterlite/cockle/pull/13) ([@ianthomas23](https://github.com/ianthomas23))
- Add support for stdin redirect from file such as 'wc \< somefile' [#12](https://github.com/jupyterlite/cockle/pull/12) ([@ianthomas23](https://github.com/ianthomas23))
- Support 'cd -' [#11](https://github.com/jupyterlite/cockle/pull/11) ([@ianthomas23](https://github.com/ianthomas23))
- Support environment variables that persist beyond single commands [#10](https://github.com/jupyterlite/cockle/pull/10) ([@ianthomas23](https://github.com/ianthomas23))
- Support output to file, including append [#9](https://github.com/jupyterlite/cockle/pull/9) ([@ianthomas23](https://github.com/ianthomas23))
- Add grep command [#7](https://github.com/jupyterlite/cockle/pull/7) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2024-07-04&to=2024-07-22&type=c))

[@ianthomas23](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2024-07-04..2024-07-22&type=Issues)

## 0.0.4

([Full Changelog](https://github.com/jupyterlite/cockle/compare/v0.0.3...da2f7736a262bd7561d335f20b9c5cfeedb4976d))

### Enhancements made

- Use WASM commands [#6](https://github.com/jupyterlite/cockle/pull/6) ([@ianthomas23](https://github.com/ianthomas23))

### Bugs fixed

- Fix empty listing [#5](https://github.com/jupyterlite/cockle/pull/5) ([@ianthomas23](https://github.com/ianthomas23))

### Contributors to this release

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2024-05-29&to=2024-07-04&type=c))

[@ianthomas23](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Aianthomas23+updated%3A2024-05-29..2024-07-04&type=Issues)

## 0.0.3

([Full Changelog](https://github.com/jupyterlite/cockle/compare/564c3eeb2cac64b3a9c4cf40d5c04b76aeda5707...fb1b4b169d63334cc1e0b65007dc6012c971629e))

### Maintenance and upkeep improvements

- Update default version spec to `patch` [#4](https://github.com/jupyterlite/cockle/pull/4) ([@jtpio](https://github.com/jtpio))
- Add releaser workflows [#3](https://github.com/jupyterlite/cockle/pull/3) ([@jtpio](https://github.com/jtpio))
- Rename package to `@jupyterlite/cockle` [#2](https://github.com/jupyterlite/cockle/pull/2) ([@jtpio](https://github.com/jtpio))

### Contributors to this release

([GitHub contributors page for this release](https://github.com/jupyterlite/cockle/graphs/contributors?from=2024-04-17&to=2024-05-29&type=c))

[@jtpio](https://github.com/search?q=repo%3Ajupyterlite%2Fcockle+involves%3Ajtpio+updated%3A2024-04-17..2024-05-29&type=Issues)
