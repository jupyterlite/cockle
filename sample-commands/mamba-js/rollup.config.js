import commonjs from '@rollup/plugin-commonjs';
import json from '@rollup/plugin-json';
import { nodeResolve } from '@rollup/plugin-node-resolve';
import typescript from '@rollup/plugin-typescript';

const inputs = ['mamba-js.ts']

// untarjs imports its .wasm file to obtain a default URL for it. We always pass our own URL so
// the default is not used.
const ignoreWasmImport = {
  name: 'ignore-wasm-import',
  load(id) {
    if (id.endsWith('.wasm')) {
      return 'export default "";';
    }
  }
};

const config = [];
inputs.forEach((x) => {
  config.push({
    input: 'src/' + x,
    output: {
      dir: 'lib',
      format: 'iife',
      name: 'Module',
      sourcemap: false
    },
    plugins: [
      typescript(),
      nodeResolve(),
      json(),
      // untarjs only requires these when running in Node.
      commonjs({ ignore: ['fs', 'path', 'crypto'] }),
      ignoreWasmImport
    ]
  });
});

export default config;
