import { succeedsWithin } from './succeeds-within';

describe('succeedsWithin', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('returns true when the operation succeeds in time', async () => {
    await expect(
      succeedsWithin(() => Promise.resolve('ok'), 100),
    ).resolves.toBe(true);
  });

  it('returns false when the operation fails', async () => {
    await expect(
      succeedsWithin(() => Promise.reject(new Error('down')), 100),
    ).resolves.toBe(false);
  });

  it('returns false when the operation takes longer than the timeout', async () => {
    jest.useFakeTimers();
    const result = succeedsWithin(() => new Promise(() => {}), 100);

    await jest.advanceTimersByTimeAsync(100);

    await expect(result).resolves.toBe(false);
  });
});
