import type { IPosixSignal, StdinResult } from '../../src/buffered_io/defs';
import { WorkerIO } from '../../src/buffered_io/worker_io';
import { PosixSignal } from '../../src/posix_signal';

// Same as WorkerIO.ZERO_TIMEOUT_POLL_INTERVAL_MS, which is private.
const INTERVAL_MS = 10;

/**
 * WorkerIO that records the timeout of each stdin request and replies with the next of the
 * supplied replies, or an empty string (nothing waiting) if there are none left.
 */
class TestWorkerIO extends WorkerIO {
  replies: StdinResult[] = [];
  requests: number[] = [];

  protected _getStdin(timeoutMs: number): StdinResult {
    this.requests.push(timeoutMs);
    return this.replies.shift() ?? '';
  }

  protected async _getStdinAsync(timeoutMs: number): Promise<StdinResult> {
    return this._getStdin(timeoutMs);
  }
}

/**
 * Create an enabled TestWorkerIO with control of the time returned by performance.now().
 */
async function setup() {
  const clock = { now: 1000 };
  jest.spyOn(performance, 'now').mockImplementation(() => clock.now);

  const signals: IPosixSignal[] = [];
  const io = new TestWorkerIO(
    () => {},
    item => signals.push(item)
  );
  await io.enable();
  return { clock, io, signals };
}

describe('WorkerIO', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('pollInput with zero timeout', () => {
    test('should make a request if there has not been one before', async () => {
      const { io } = await setup();
      expect(io.pollInput(0)).toBe(false);
      expect(io.requests).toEqual([0]);
    });

    test('should not make a request soon after a reply that nothing is waiting', async () => {
      const { clock, io } = await setup();
      io.pollInput(0);
      clock.now += INTERVAL_MS - 1;
      expect(io.pollInput(0)).toBe(false);
      expect(io.requests).toEqual([0]);
    });

    test('should make a request once the interval has passed', async () => {
      const { clock, io } = await setup();
      io.pollInput(0);
      clock.now += INTERVAL_MS;
      expect(io.pollInput(0)).toBe(false);
      expect(io.requests).toEqual([0, 0]);
    });

    test('should see input that arrives during the interval once it has passed', async () => {
      const { clock, io } = await setup();
      io.pollInput(0);
      io.replies.push('a');
      clock.now += INTERVAL_MS - 1;
      expect(io.pollInput(0)).toBe(false);
      clock.now += 1;
      expect(io.pollInput(0)).toBe(true);
      expect(io.requests).toEqual([0, 0]);
    });

    test('should not make a request soon after a timed poll that expired', async () => {
      const { io } = await setup();
      expect(io.pollInput(100)).toBe(false);
      expect(io.pollInput(0)).toBe(false);
      expect(io.requests).toEqual([100]);
    });

    test('should make a request straight after a reply of characters', async () => {
      const { io } = await setup();
      io.replies.push('a');
      expect(io.pollInput(0)).toBe(true);
      expect(io.read(null)).toEqual(['a'.charCodeAt(0)]);
      expect(io.pollInput(0)).toBe(false);
      expect(io.requests).toEqual([0, 0]);
    });

    test('should make a request straight after a reply of a signal', async () => {
      const { io, signals } = await setup();
      const signal = { signal: PosixSignal.SIGWINCH, args: { rows: 10, columns: 80 } };
      io.replies.push([signal]);
      expect(io.pollInput(0)).toBe(false);
      expect(signals).toEqual([signal]);
      expect(io.pollInput(0)).toBe(false);
      expect(io.requests).toEqual([0, 0]);
    });
  });

  describe('pollInput with non-zero timeout', () => {
    test('should always make a request', async () => {
      const { io } = await setup();
      io.pollInput(0);
      expect(io.pollInput(100)).toBe(false);
      expect(io.pollInput(-1)).toBe(false);
      expect(io.requests).toEqual([0, 100, -1]);
    });
  });
});
