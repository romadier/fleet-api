import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { CacheService } from '../../common/cache/cache.service';
import { succeedsWithin } from '../../common/utils/succeeds-within';
import { AuditService } from '../audit/audit.service';
import { ReadinessDto } from './dto/health.dto';

const CHECK_TIMEOUT_MS = 2000;

const toStatus = (isUp: boolean) => (isUp ? 'up' : 'down');

@Injectable()
export class HealthService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly cacheService: CacheService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Only the database is required. Redis and RabbitMQ are reported but do not
   * make the API unavailable, because it keeps working without them (the
   * cache falls back to the database, the audit log is skipped).
   */
  async checkReadiness(): Promise<ReadinessDto> {
    const [database, cache, auditQueue] = await Promise.all([
      succeedsWithin(() => this.dataSource.query('SELECT 1'), CHECK_TIMEOUT_MS),
      succeedsWithin(() => this.cacheService.ping(), CHECK_TIMEOUT_MS),
      succeedsWithin(() => this.auditService.connect(), CHECK_TIMEOUT_MS),
    ]);

    return {
      status: !database
        ? 'unavailable'
        : !cache || !auditQueue
          ? 'degraded'
          : 'ok',
      checks: {
        database: toStatus(database),
        cache: toStatus(cache),
        auditQueue: toStatus(auditQueue),
      },
    };
  }
}
