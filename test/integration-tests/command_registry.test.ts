/*
import { expect } from '@playwright/test';
import { describeCoiAndNonCoi, test } from './utils';

describeCoiAndNonCoi('CommandRegistry', () => {
  test('should store commands', async ({ page }) => {
    const output = await page.evaluate(() => {
      const registry = globalThis.cockle.CommandRegistry.instance();
      return [
        registry.get('cat') !== null,
        registry.get('echo') !== null,
        registry.get('env') !== null,
        registry.get('ls') !== null,
        registry.get('unknown') !== null
      ];
    });
    expect(output[0]).toBeTruthy();
    expect(output[1]).toBeTruthy();
    expect(output[2]).toBeTruthy();
    expect(output[3]).toBeTruthy();
    expect(output[4]).toBeFalsy();
  });

  test('should match command names', async ({ page }) => {
    const output = await page.evaluate(() => {
      const registry = globalThis.cockle.CommandRegistry.instance();
      return [registry.match('unkn'), registry.match('ec'), registry.match('e')];
    });
    expect(output[0]).toEqual([]);
    expect(output[1]).toEqual(['echo']);
    expect(output[2]).toEqual(['echo', 'env', 'export', 'expr']);
  });
});
*/

import { expect } from '@playwright/test';
import { describeCoiAndNonCoi, test } from './utils';

describeCoiAndNonCoi('CommandRegistry', () => {
  test('should not register JavaScript command with invalid name', async ({ page }) => {
    const output = await page.evaluate(async () => {
      const { javaScriptCommands, shellSetupEmpty } = globalThis.cockle;
      const { url } = javaScriptCommands[0];
      const { shell, output } = await shellSetupEmpty({
        javaScriptCommands: [{ name: 'invalid.name', url }]
      });
      await shell.inputLine('cockle-config command invalid.name');
      const out0 = output.textAndClear();
      await shell.inputLine('cockle-config module invalid.name');
      return [out0, output.text];
    });
    expect(output[0]).toMatch('\r\nError: Unknown command(s): invalid.name\r\n');
    expect(output[1]).toMatch('\r\nError: Unknown module(s): invalid.name\r\n');
  });

  test('should not register external command with invalid name', async ({ page }) => {
    const output = await page.evaluate(async () => {
      const { externalCommands, shellSetupEmpty } = globalThis.cockle;
      const { command } = externalCommands[0];
      const { shell, output } = await shellSetupEmpty({
        externalCommands: [{ name: 'invalid.name', command }]
      });
      await shell.inputLine('cockle-config command invalid.name');
      const out0 = output.textAndClear();
      await shell.inputLine('cockle-config module invalid.name');
      return [out0, output.text];
    });
    expect(output[0]).toMatch('\r\nError: Unknown command(s): invalid.name\r\n');
    expect(output[1]).toMatch('\r\nError: Unknown module(s): invalid.name\r\n');
  });

  test('should replace external command with JavaScript command of same name', async ({ page }) => {
    const output = await page.evaluate(async () => {
      const { externalCommands, javaScriptCommands, shellSetupEmpty } = globalThis.cockle;
      const { command } = externalCommands[0];
      const { url } = javaScriptCommands[0];
      const { shell, output } = await shellSetupEmpty({
        externalCommands: [{ name: 'duplicate', command }],
        javaScriptCommands: [{ name: 'duplicate', url }]
      });
      await shell.inputLine('cockle-config command duplicate');
      const out0 = output.textAndClear();
      await shell.inputLine('cockle-config module duplicate');
      return [out0, output.text];
    });
    expect(output[0]).toMatch('│ duplicate │ duplicate │ <javascript> │');
    expect(output[0]).not.toMatch('<external>');
    expect(output[1]).toMatch('│ duplicate │ <javascript> │');
    expect(output[1]).not.toMatch('<external>');
  });

  test('should register only one of two JavaScript commands of same name', async ({ page }) => {
    const output = await page.evaluate(async () => {
      const { javaScriptCommands, shellSetupEmpty } = globalThis.cockle;
      const { url } = javaScriptCommands[0];
      const { shell, output } = await shellSetupEmpty({
        javaScriptCommands: [
          { name: 'duplicate', url },
          { name: 'duplicate', url }
        ]
      });
      await shell.inputLine('cockle-config command duplicate');
      const out0 = output.textAndClear();
      await shell.inputLine('cockle-config module duplicate');
      return [out0, output.text];
    });
    expect(output[0].match(/<javascript>/g)).toHaveLength(1);
    expect(output[1].match(/<javascript>/g)).toHaveLength(1);
  });
});
