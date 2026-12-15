import type { IShell } from '@jupyterlite/cockle';
import { Shell, ShellManager } from '@jupyterlite/cockle';
import { FitAddon } from '@xterm/addon-fit';
import { Unicode11Addon } from '@xterm/addon-unicode11';
import { Terminal } from '@xterm/xterm';
import type { IDemo } from './defs';
import { externalCommand } from '../../sample-commands/external/external_command';
import { externalPagerCommand } from '../../sample-commands/external/external_command_pager';
import {
  externalRun,
  externalTabComplete
} from '../../sample-commands/external/external_command_tab';
import { externalTuiCommand } from '../../sample-commands/external/external_command_tui';

export async function runDemo(useLocalCorsProxy: boolean) {
  // Directory containing the current page, so that relative URLs work for any page.
  const baseUrl = new URL('.', window.location.href).href;
  const shellManager = new ShellManager();
  const browsingContextId = await shellManager.installServiceWorker(baseUrl);

  // JavaScript command to put in the file system rather than the CommandRegistry.
  const response = await fetch(new URL('util-js/js-tab.js', baseUrl));
  const fsTab = await response.text();

  // WebAssembly command to put in the file system, needs both .js and .wasm files.
  const jsResponse = await fetch(new URL('util-wasm/wasm-test.js', baseUrl));
  const wasmResponse = await fetch(new URL('util-wasm/wasm-test.wasm', baseUrl));
  const fsFiles: IShell.IFiles = {
    '/bin/fs-tab.js': fsTab,
    '/bin/fs-wasm-test.js': await jsResponse.text(),
    '/bin/fs-wasm-test.wasm': new Uint8Array(await wasmResponse.arrayBuffer())
  };

  const targetDivs = document.querySelectorAll<HTMLElement>('.targetdiv');
  const demos = [...targetDivs].map(targetDiv => {
    const demo = new Demo({
      baseUrl,
      browsingContextId,
      fsFiles,
      shellManager,
      targetDiv,
      useLocalCorsProxy
    });

    // Theme selector that is a sibling of the targetDiv controls that shell only.
    const themeSelect = targetDiv.parentElement?.querySelector<HTMLSelectElement>('.theme-select');
    themeSelect?.addEventListener('change', (event: any) => {
      const [foreground, background, mode] = themeSelect.value.split('-');
      demo.setTheme(foreground, background, mode);
    });

    return demo;
  });

  await Promise.all(demos.map(demo => demo.start()));
}

export class Demo {
  constructor(options: IDemo.IOptions) {
    this._targetDiv = options.targetDiv;

    const termOptions = {
      allowProposedApi: true, // Needed for unicode support.
      fontSize: 14,
      theme: {
        foreground: 'white',
        background: 'black',
        cursor: 'silver'
      }
    };
    this._term = new Terminal(termOptions);

    this._fitAddon = new FitAddon();
    this._term.loadAddon(this._fitAddon);

    // Use unicode 11 character widths so that emojis are 2 columns wide.
    this._term.loadAddon(new Unicode11Addon());
    this._term.unicode.activeVersion = '11';

    const { baseUrl, browsingContextId, shellManager } = options;

    const shellOptions: IShell.IOptions = {
      browsingContextId,
      baseUrl,
      wasmBaseUrl: baseUrl,
      user: 'demo_user',
      outputCallback: this.outputCallback.bind(this),
      shellManager,
      externalCommands: [
        { name: 'external-cmd', command: externalCommand },
        { name: 'external-pager', command: externalPagerCommand },
        { name: 'external-tab', command: externalRun, tabComplete: externalTabComplete },
        { name: 'external-tui', command: externalTuiCommand }
      ],
      javaScriptCommands: [{ name: 'mamba-js', url: new URL('mamba-js.js', baseUrl).href }],
      initialDirectories: ['dir'],
      initialFiles: {
        'file.txt': 'This is the contents of the file',
        'other.txt': 'Some other file\nSecond line',
        'months.txt':
          'January\nFebruary\nMarch\nApril\nMay\nJune\nJuly\nAugust\nSeptember\nOctober\nNovember\nDecember\n',
        'factorial.lua':
          'function factorial(n)\n' +
          '  if n == 0 then\n' +
          '    return 1\n' +
          '  else\n' +
          '    return n * factorial(n-1)\n' +
          '  end\n' +
          'end\n' +
          'print(factorial(tonumber(arg[1])))\n',
        ...options.fsFiles
      }
    };

    if (options.useLocalCorsProxy) {
      shellOptions.environment = { GIT_CORS_PROXY: 'http://localhost:8881/' };
    }

    this._shell = new Shell(shellOptions);
  }

  async start(): Promise<void> {
    this._term!.onResize(async (arg: any) => await this.onResize(arg));
    this._term!.onData(async (data: string) => await this.onData(data));

    const resizeObserver = new ResizeObserver(entries => {
      this._fitAddon!.fit();
    });

    this._term!.open(this._targetDiv);
    await this._shell.start();
    resizeObserver.observe(this._targetDiv);
  }

  async onData(data: string): Promise<void> {
    await this._shell.input(data);
  }

  async onResize(arg: any): Promise<void> {
    await this._shell.setSize({ rows: arg.rows, columns: arg.cols });
  }

  private outputCallback(text: string): void {
    this._term!.write(text);
  }

  setTheme(foreground: string, background: string, mode: string): void {
    const theme = {
      ...this._term.options,
      foreground,
      background
    };
    this._term.options.theme = theme;

    const isDark = mode === 'light' ? false : mode === 'dark' ? true : undefined;
    this._shell.themeChange(isDark);

    // Fix colour of targetDiv so that the terminal border is the correct colour.
    this._targetDiv.style.setProperty('--target-background', background);
  }

  private _targetDiv: HTMLElement;
  private _term: Terminal;
  private _fitAddon: FitAddon;
  private _shell: IShell;
}
