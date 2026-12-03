import { ConfigService } from '@nestjs/config';
import { Redis } from 'ioredis';
import { CacheService } from './cache.service';

describe('CacheService', () => {
  const TTL_SECONDS = 60;

  let cacheService: CacheService;
  let redis: { get: jest.Mock; set: jest.Mock; incr: jest.Mock };
  let loader: jest.Mock;

  beforeEach(() => {
    redis = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue('OK'),
      incr: jest.fn().mockResolvedValue(1),
    };
    loader = jest.fn().mockResolvedValue({ id: 1 });
    const configService = {
      getOrThrow: jest.fn().mockReturnValue(TTL_SECONDS),
    } as unknown as ConfigService;

    cacheService = new CacheService(redis as unknown as Redis, configService);
    jest.spyOn(cacheService['logger'], 'warn').mockImplementation(() => {});
  });

  it('returns the cached value without calling the loader', async () => {
    redis.get
      .mockResolvedValueOnce('3') // namespace version
      .mockResolvedValueOnce(JSON.stringify({ id: 1, cached: true }));

    const result = await cacheService.getOrSet('vehicles', 'id:1', loader);

    expect(result).toEqual({ id: 1, cached: true });
    expect(redis.get).toHaveBeenLastCalledWith('vehicles:v3:id:1');
    expect(loader).not.toHaveBeenCalled();
  });

  it('loads and stores the value with the configured TTL on a miss', async () => {
    const result = await cacheService.getOrSet('vehicles', 'id:1', loader);

    expect(result).toEqual({ id: 1 });
    expect(redis.set).toHaveBeenCalledWith(
      'vehicles:v0:id:1',
      JSON.stringify({ id: 1 }),
      'EX',
      TTL_SECONDS,
    );
  });

  it('does not cache a value when the loader fails', async () => {
    loader.mockRejectedValue(new Error('not found'));

    await expect(
      cacheService.getOrSet('vehicles', 'id:1', loader),
    ).rejects.toThrow('not found');
    expect(redis.set).not.toHaveBeenCalled();
  });

  it('falls back to the loader when Redis cannot be read', async () => {
    redis.get.mockRejectedValue(new Error('connection refused'));

    await expect(
      cacheService.getOrSet('vehicles', 'id:1', loader),
    ).resolves.toEqual({ id: 1 });
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('still returns the value when Redis cannot be written', async () => {
    redis.set.mockRejectedValue(new Error('connection refused'));

    await expect(
      cacheService.getOrSet('vehicles', 'id:1', loader),
    ).resolves.toEqual({ id: 1 });
  });

  it('invalidates a namespace by incrementing its version', async () => {
    await cacheService.invalidate('vehicles');

    expect(redis.incr).toHaveBeenCalledWith('vehicles:version');
  });

  it('does not fail when the invalidation cannot reach Redis', async () => {
    redis.incr.mockRejectedValue(new Error('connection refused'));

    await expect(cacheService.invalidate('vehicles')).resolves.toBeUndefined();
  });
});
