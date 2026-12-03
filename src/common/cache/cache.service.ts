import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis } from 'ioredis';
import { REDIS_CLIENT } from './cache.constants';

/**
 * Cache-aside helper on top of Redis.
 *
 * Keys are versioned per namespace ("vehicles:v3:list:page=1"). Invalidating a
 * namespace increments its version, so every old key stops being read at once
 * and expires on its own TTL.
 *
 * Redis is an optimization: any Redis error is logged and the loader result is
 * returned, so the API keeps working (slower) while Redis is unavailable.
 */
@Injectable()
export class CacheService {
  private readonly logger = new Logger(CacheService.name);
  private readonly ttlSeconds: number;

  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    configService: ConfigService,
  ) {
    this.ttlSeconds = configService.getOrThrow<number>('CACHE_TTL_SECONDS');
  }

  async getOrSet<T>(
    namespace: string,
    key: string,
    loader: () => Promise<T>,
  ): Promise<T> {
    let cacheKey: string;
    try {
      const version = (await this.redis.get(this.versionKey(namespace))) ?? '0';
      cacheKey = `${namespace}:v${version}:${key}`;

      const cached = await this.redis.get(cacheKey);
      if (cached !== null) {
        return JSON.parse(cached) as T;
      }
    } catch (error) {
      this.logFailure('read', error);
      return loader();
    }

    const value = await loader();

    try {
      await this.redis.set(
        cacheKey,
        JSON.stringify(value),
        'EX',
        this.ttlSeconds,
      );
    } catch (error) {
      this.logFailure('write', error);
    }

    return value;
  }

  /** Rejects when Redis is unreachable. Used by the readiness check. */
  async ping(): Promise<void> {
    await this.redis.ping();
  }

  async invalidate(namespace: string): Promise<void> {
    try {
      await this.redis.incr(this.versionKey(namespace));
    } catch (error) {
      this.logFailure('invalidate', error);
    }
  }

  private versionKey(namespace: string): string {
    return `${namespace}:version`;
  }

  private logFailure(operation: string, error: unknown): void {
    const message = error instanceof Error ? error.message : String(error);
    this.logger.warn(`Cache ${operation} failed: ${message}`);
  }
}
