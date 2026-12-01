import {
  BooleanArgument,
  MultiStringArgument,
  PositionalArguments,
  StringArgument
} from '../../src/argument';
import { CommandArguments, SubcommandArguments } from '../../src/arguments';
import type { ITabCompleteContext } from '../../src/context';
import type { IOutput } from '../../src/io';

class BooleanArgs extends CommandArguments {
  flag = new BooleanArgument('f', 'flag', 'some flag');
  bool = new BooleanArgument('b', 'bool', 'other flag');
}

class PositionalArgs extends CommandArguments {
  flag = new BooleanArgument('f', 'flag', 'some flag');
  positional = new PositionalArguments();
}

class AtLeastOnePositionalArgs extends CommandArguments {
  positional = new PositionalArguments({ min: 1 });
}

class MaxTwoPositionalArgs extends CommandArguments {
  positional = new PositionalArguments({ max: 2 });
}

class StringArgs extends CommandArguments {
  flag = new BooleanArgument('f', 'flag', 'some flag');
  single = new StringArgument('s', 'single', 'single string');
  multi = new MultiStringArgument('m', 'multi', 'multiple strings');
}

class ASubcommandArgs extends SubcommandArguments {
  version = new BooleanArgument('v', 'version', 'subcommand version');
}

class WithSubcommanArgs extends CommandArguments {
  version = new BooleanArgument('v', 'version', 'command version');
  subcommands = {
    asub: new ASubcommandArgs('asub', 'example subcommand')
  };
}

class LeafSubcommandArgs extends SubcommandArguments {
  leafFlag = new BooleanArgument('l', 'leaf-flag', 'leaf flag');
}

class MidSubcommandArgs extends SubcommandArguments {
  version = new BooleanArgument('v', 'version', 'mid version');
  subcommands = {
    leaf: new LeafSubcommandArgs('leaf', 'nested subcommand')
  };
}

class FallthroughArgs extends CommandArguments {
  simple = new BooleanArgument('s', 'simple', 'simple output');
  version = new BooleanArgument('v', 'version', 'command version');
  other = new BooleanArgument('o', 'other', 'not fallthrough');
  subcommands = {
    mid: new MidSubcommandArgs('mid', 'example subcommand').fallthrough(this.simple, this.version),
    plain: new ASubcommandArgs('plain', 'no fallthrough')
  };
}

function helpText(args: CommandArguments): string {
  let text = '';
  args.writeHelp({ write: (s: string) => (text += s) } as IOutput);
  return text;
}

describe('CommandArguments', () => {
  test('should support boolean arguments', () => {
    const args0 = new BooleanArgs().parse([]);
    expect(args0.flag.isSet).toBeFalsy();
    expect(args0.bool.isSet).toBeFalsy();

    const args1 = new BooleanArgs().parse(['-f']);
    expect(args1.flag.isSet).toBeTruthy();
    expect(args1.bool.isSet).toBeFalsy();

    const args2 = new BooleanArgs().parse(['--flag', '-b']);
    expect(args2.flag.isSet).toBeTruthy();
    expect(args2.bool.isSet).toBeTruthy();
  });

  test('should validate length of argument short and long names', () => {
    expect(() => new BooleanArgument('ff', '', 'some flag')).toThrow(
      /Argument shortName ff must be a string of length 1/
    );
    expect(() => new BooleanArgument('', 'f', 'some flag')).toThrow(
      /Argument longName f must be a string of length greater than 1/
    );
  });

  test('should throw error on unrecognised argument', () => {
    expect(() => new BooleanArgs().parse(['-x'])).toThrow(/No such shortName argument 'x'/);
    expect(() => new BooleanArgs().parse(['--xyz'])).toThrow(/No such longName argument 'xyz'/);
    expect(() => new BooleanArgs().parse(['abc'])).toThrow(/Unrecognised argument: 'abc'/);
  });

  test('should support positional arguments', () => {
    const args0 = new PositionalArgs().parse([]);
    expect(args0.positional.length).toEqual(0);
    expect(args0.positional.strings).toEqual([]);
    expect(args0.positional.isSet).toBeFalsy();

    const args1 = new PositionalArgs().parse(['xyz']);
    expect(args1.positional.length).toEqual(1);
    expect(args1.positional.strings).toEqual(['xyz']);
    expect(args1.positional.isSet).toBeTruthy();

    const args2 = new PositionalArgs().parse(['abc', 'def']);
    expect(args2.positional.length).toEqual(2);
    expect(args2.positional.strings).toEqual(['abc', 'def']);
    expect(args2.positional.isSet).toBeTruthy();
  });

  test('should throw error on argument after positional arguments', () => {
    expect(() => new PositionalArgs().parse(['abc', '-f'])).toThrow(
      /Cannot have named argument after positional arguments/
    );
  });

  test('should support minimum number of positional arguments', () => {
    const arga = new AtLeastOnePositionalArgs().parse(['abc']);
    expect(arga.positional.length).toEqual(1);
    expect(arga.positional.strings).toEqual(['abc']);
    expect(arga.positional.isSet).toBeTruthy();

    expect(() => new AtLeastOnePositionalArgs().parse([])).toThrow(
      /Insufficient positional arguments/
    );
  });

  test('should support maximum number of positional arguments', () => {
    const args0 = new MaxTwoPositionalArgs().parse([]);
    expect(args0.positional.length).toEqual(0);
    expect(args0.positional.strings).toEqual([]);
    expect(args0.positional.isSet).toBeFalsy();

    const args1 = new MaxTwoPositionalArgs().parse(['abc']);
    expect(args1.positional.length).toEqual(1);
    expect(args1.positional.strings).toEqual(['abc']);
    expect(args1.positional.isSet).toBeTruthy();

    const args2 = new MaxTwoPositionalArgs().parse(['abc', 'def']);
    expect(args2.positional.length).toEqual(2);
    expect(args2.positional.strings).toEqual(['abc', 'def']);
    expect(args2.positional.isSet).toBeTruthy();

    expect(() => new MaxTwoPositionalArgs().parse(['abc', 'def', 'ghi'])).toThrow(
      /Too many positional arguments/
    );
  });

  test('should not set string argument if not specified', () => {
    const args = new StringArgs().parse([]);
    expect(args.single.isSet).toBeFalsy();
    expect(args.single.string).toBeUndefined();
    expect(args.multi.isSet).toBeFalsy();
    expect(args.multi.strings).toEqual([]);
  });

  [['-s', 'aa'], ['-s=aa'], ['--single', 'aa'], ['--single=aa']].forEach(argv => {
    test(`should support string argument using ${argv.join(' ')}`, () => {
      const args = new StringArgs().parse(argv);
      expect(args.single.isSet).toBeTruthy();
      expect(args.single.string).toEqual('aa');
      expect(args.flag.isSet).toBeFalsy();
    });
  });

  test('should support string argument value starting with - or containing =', () => {
    const args0 = new StringArgs().parse(['-s', '-f']);
    expect(args0.single.string).toEqual('-f');
    expect(args0.flag.isSet).toBeFalsy();

    const args1 = new StringArgs().parse(['--single=-5']);
    expect(args1.single.string).toEqual('-5');

    const args2 = new StringArgs().parse(['--single=a=b']);
    expect(args2.single.string).toEqual('a=b');
  });

  test('should continue after string argument', () => {
    const args0 = new StringArgs().parse(['-s', 'aa', '-f']);
    expect(args0.single.string).toEqual('aa');
    expect(args0.flag.isSet).toBeTruthy();

    const args1 = new StringArgs().parse(['--single=aa', '-f']);
    expect(args1.single.string).toEqual('aa');
    expect(args1.flag.isSet).toBeTruthy();
  });

  test('should overwrite string argument if specified more than once', () => {
    const args = new StringArgs().parse(['-s', 'aa', '--single=bb']);
    expect(args.single.string).toEqual('bb');
  });

  test('should support multiple string argument', () => {
    const args0 = new StringArgs().parse(['-m', 'aa']);
    expect(args0.multi.isSet).toBeTruthy();
    expect(args0.multi.strings).toEqual(['aa']);

    const args1 = new StringArgs().parse(['-m', 'aa', '--multi=bb', '-m=cc', '--multi', 'dd']);
    expect(args1.multi.isSet).toBeTruthy();
    expect(args1.multi.strings).toEqual(['aa', 'bb', 'cc', 'dd']);
  });

  test('should throw error if string argument has no value', () => {
    expect(() => new StringArgs().parse(['-s'])).toThrow(/Argument '-s' requires a value/);
    expect(() => new StringArgs().parse(['--single'])).toThrow(
      /Argument '--single' requires a value/
    );
    expect(() => new StringArgs().parse(['-f', '--multi'])).toThrow(
      /Argument '--multi' requires a value/
    );
  });

  test('should only allow last of combined shortName arguments to take a value', () => {
    const args0 = new StringArgs().parse(['-fs', 'aa']);
    expect(args0.flag.isSet).toBeTruthy();
    expect(args0.single.string).toEqual('aa');

    const args1 = new StringArgs().parse(['-fs=aa']);
    expect(args1.flag.isSet).toBeTruthy();
    expect(args1.single.string).toEqual('aa');

    expect(() => new StringArgs().parse(['-sf', 'aa'])).toThrow(/Argument '-s' requires a value/);
  });

  test('should throw error if boolean argument is given a value', () => {
    expect(() => new StringArgs().parse(['-f=x'])).toThrow(/Argument '-f' does not take a value/);
    expect(() => new StringArgs().parse(['--flag=x'])).toThrow(
      /Argument '--flag' does not take a value/
    );
  });

  test('should show values taken by string arguments in help', () => {
    const help = helpText(new StringArgs());
    expect(help).toMatch(/-f, --flag\s+some flag\n/);
    expect(help).toMatch(/-s, --single <value>\s+single string\n/);
    expect(help).toMatch(/-m, --multi <value>\.\.\.\s+multiple strings\n/);
  });

  test('should support subcommand', () => {
    const args0 = new WithSubcommanArgs().parse(['-v']);
    expect(args0.version.isSet).toBeTruthy();
    expect(args0.subcommands.asub.isSet).toBeFalsy();
    expect(args0.subcommands.asub.version.isSet).toBeFalsy();

    const args1 = new WithSubcommanArgs().parse(['asub']);
    expect(args1.version.isSet).toBeFalsy();
    expect(args1.subcommands.asub.isSet).toBeTruthy();
    expect(args1.subcommands.asub.version.isSet).toBeFalsy();

    const args2 = new WithSubcommanArgs().parse(['asub', '-v']);
    expect(args2.version.isSet).toBeFalsy();
    expect(args2.subcommands.asub.isSet).toBeTruthy();
    expect(args2.subcommands.asub.version.isSet).toBeTruthy();
  });

  ['-s', '--simple'].forEach(option => {
    test(`should set fallthrough argument from subcommand using ${option}`, () => {
      const args = new FallthroughArgs().parse(['mid', option]);
      expect(args.simple.isSet).toBeTruthy();
      expect(args.subcommands.mid.isSet).toBeTruthy();
    });
  });

  test('should not set fallthrough argument if not specified', () => {
    const args = new FallthroughArgs().parse(['mid']);
    expect(args.simple.isSet).toBeFalsy();
    expect(args.subcommands.mid.isSet).toBeTruthy();
  });

  test('should only accept arguments that fall through in subcommand', () => {
    expect(() => new FallthroughArgs().parse(['mid', '-o'])).toThrow(
      /No such shortName argument 'o'/
    );
    expect(() => new FallthroughArgs().parse(['plain', '--simple'])).toThrow(
      /No such longName argument 'simple'/
    );
  });

  test('should prefer own argument of subcommand to fallthrough argument', () => {
    const args = new FallthroughArgs().parse(['mid', '-v']);
    expect(args.subcommands.mid.version.isSet).toBeTruthy();
    expect(args.version.isSet).toBeFalsy();
  });

  test('should fall through to nested subcommand', () => {
    const args = new FallthroughArgs().parse(['mid', 'leaf', '-sl']);
    expect(args.simple.isSet).toBeTruthy();
    expect(args.subcommands.mid.subcommands.leaf.isSet).toBeTruthy();
    expect(args.subcommands.mid.subcommands.leaf.leafFlag.isSet).toBeTruthy();
  });

  test('should include fallthrough arguments in subcommand help', () => {
    const { mid } = new FallthroughArgs().subcommands;
    const midHelp = helpText(mid);
    expect(midHelp).toMatch(/-s, --simple\s+simple output\n/);
    expect(midHelp).not.toMatch(/--other/);

    const leafHelp = helpText(mid.subcommands.leaf);
    expect(leafHelp).toMatch(/-s, --simple\s+simple output\n/);
    expect(leafHelp).toMatch(/-v, --version\s+command version\n/);
    expect(leafHelp).toMatch(/-l, --leaf-flag\s+leaf flag\n/);
  });

  test('should not show fallthrough argument in help if hidden by own argument', () => {
    const midHelp = helpText(new FallthroughArgs().subcommands.mid);
    expect(midHelp.match(/--version/g)).toHaveLength(1);
    expect(midHelp).toMatch(/-v, --version\s+mid version\n/);
  });

  test('should not show fallthrough argument in help twice', () => {
    const args = new FallthroughArgs();
    const { mid } = args.subcommands;
    mid.fallthrough(args.simple);
    expect(helpText(mid).match(/--simple/g)).toHaveLength(1);
    expect(helpText(mid.subcommands.leaf).match(/--simple/g)).toHaveLength(1);
  });

  test('should include fallthrough arguments in subcommand tab completion', async () => {
    const context = { name: 'cmd', shellId: '', args: ['mid', '--'] } as ITabCompleteContext;
    const result = await new FallthroughArgs().tabComplete(context);
    expect(result.possibles).toEqual(['--simple', '--version']);
  });
});
