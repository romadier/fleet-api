import { DataSource } from 'typeorm';
import { CacheService } from '../../common/cache/cache.service';
import { AuditService } from '../audit/audit.service';
import { HealthService } from './health.service';

describe('HealthService', () => {
  let service: HealthService;
  let dataSource: { query: jest.Mock };
  let cacheService: { ping: jest.Mock };
  let auditService: { connect: jest.Mock };

  beforeEach(() => {
    dataSource = { query: jest.fn().mockResolvedValue([{ '': 1 }]) };
    cacheService = { ping: jest.fn().mockResolvedValue(undefined) };
    auditService = { connect: jest.fn().mockResolvedValue(undefined) };
    service = new HealthService(
      dataSource as unknown as DataSource,
      cacheService as unknown as CacheService,
      auditService as unknown as AuditService,
    );
  });

  it('reports ok when every dependency is up', async () => {
    await expect(service.checkReadiness()).resolves.toEqual({
      status: 'ok',
      checks: { database: 'up', cache: 'up', auditQueue: 'up' },
    });
  });

  it('reports degraded, not unavailable, when Redis is down', async () => {
    cacheService.ping.mockRejectedValue(new Error('connection refused'));

    await expect(service.checkReadiness()).resolves.toMatchObject({
      status: 'degraded',
      checks: { cache: 'down' },
    });
  });

  it('reports degraded, not unavailable, when RabbitMQ is down', async () => {
    auditService.connect.mockRejectedValue(new Error('connection refused'));

    await expect(service.checkReadiness()).resolves.toMatchObject({
      status: 'degraded',
      checks: { auditQueue: 'down' },
    });
  });

  it('reports unavailable when the database is down', async () => {
    dataSource.query.mockRejectedValue(new Error('login failed'));

    await expect(service.checkReadiness()).resolves.toMatchObject({
      status: 'unavailable',
      checks: { database: 'down' },
    });
  });
});
