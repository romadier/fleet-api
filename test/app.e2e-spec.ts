import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Redis } from 'ioredis';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { REDIS_CLIENT } from '../src/common/cache/cache.constants';
import { AuditService } from '../src/modules/audit/audit.service';

describe('Fleet API (e2e)', () => {
  let app: INestApplication<App>;
  let redis: Redis;
  let token: string;
  let brandId: number;
  let modelId: number;
  let vehicleId: number;
  // The audit pipeline (RabbitMQ + worker) has its own unit tests; here the
  // publisher is replaced so the e2e tests can check what the API records.
  const auditService = {
    record: jest.fn(),
    connect: jest.fn().mockResolvedValue(undefined),
  };

  const vehicle = {
    licensePlate: 'abc-1d23',
    chassis: '9BWZZZ377VT004251',
    renavam: '26542351165',
    year: 2020,
  };

  const api = () => request(app.getHttpServer());
  const auth = () => ({ Authorization: `Bearer ${token}` });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(AuditService)
      .useValue(auditService)
      .compile();

    app = moduleRef.createNestApplication();
    await app.init();

    redis = app.get<Redis>(REDIS_CLIENT);
    await redis.flushdb();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('health', () => {
    it('answers liveness without a token', async () => {
      await api().get('/health/live').expect(200, { status: 'ok' });
    });

    it('reports readiness of the dependencies without a token', async () => {
      const response = await api().get('/health/ready').expect(200);

      expect(response.body).toEqual({
        status: 'ok',
        checks: { database: 'up', cache: 'up', auditQueue: 'up' },
      });
    });

    it('does not record health checks in the audit log', async () => {
      auditService.record.mockClear();

      await api().get('/health/live').expect(200);

      expect(auditService.record).not.toHaveBeenCalled();
    });
  });

  describe('authentication', () => {
    it('rejects requests without a token', async () => {
      await api().get('/vehicles').expect(401);
    });

    it('audits rejected requests too', async () => {
      auditService.record.mockClear();

      await api().get('/vehicles').expect(401);

      expect(auditService.record).toHaveBeenCalledWith(
        expect.objectContaining({
          method: 'GET',
          path: '/vehicles',
          statusCode: 401,
          userId: null,
        }),
      );
    });

    it('rejects invalid credentials', async () => {
      await api()
        .post('/auth/login')
        .send({ nickname: 'aivacol', password: 'wrong-password' })
        .expect(401);
    });

    it('issues a token for valid credentials', async () => {
      const response = await api()
        .post('/auth/login')
        .send({
          nickname: 'aivacol',
          password: process.env.SEED_USER_PASSWORD,
        })
        .expect(200);

      expect(response.body).toMatchObject({ tokenType: 'Bearer' });
      token = response.body.accessToken;
    });

    it('never records the password in the audit log', () => {
      const loginEntry = auditService.record.mock.calls
        .map(([entry]: [{ path: string; body: unknown }]) => entry)
        .find((entry) => entry.path === '/auth/login');

      expect(loginEntry?.body).toEqual({
        nickname: 'aivacol',
        password: '[REDACTED]',
      });
    });
  });

  describe('vehicles lifecycle', () => {
    beforeAll(async () => {
      const brand = await api()
        .post('/brands')
        .set(auth())
        .send({ name: 'Volkswagen' })
        .expect(201);
      const model = await api()
        .post('/models')
        .set(auth())
        .send({ name: 'Gol', brandId: brand.body.id })
        .expect(201);
      brandId = brand.body.id;
      modelId = model.body.id;
    });

    it('creates a vehicle with a normalized plate and the user as creator', async () => {
      const response = await api()
        .post('/vehicles')
        .set(auth())
        .send({ ...vehicle, modelId })
        .expect(201);

      expect(response.body).toMatchObject({
        licensePlate: 'ABC1D23',
        createdById: 1,
        model: { name: 'Gol', brand: { name: 'Volkswagen' } },
      });
      vehicleId = response.body.id;
    });

    it('rejects a duplicated license plate', async () => {
      await api()
        .post('/vehicles')
        .set(auth())
        .send({
          ...vehicle,
          chassis: '9BWZZZ377VT004252',
          renavam: '00000000019',
          modelId,
        })
        .expect(409);
    });

    it('rejects a creator sent in the body', async () => {
      await api()
        .post('/vehicles')
        .set(auth())
        .send({ ...vehicle, modelId, createdById: 99 })
        .expect(400);
    });

    it('lists vehicles with pagination metadata', async () => {
      const response = await api().get('/vehicles').set(auth()).expect(200);

      expect(response.body.meta).toEqual({
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
      });
    });

    it('rejects a page size above the maximum', async () => {
      await api().get('/vehicles?limit=500').set(auth()).expect(400);
    });

    it('caches a vehicle query in Redis', async () => {
      await api().get(`/vehicles/${vehicleId}`).set(auth()).expect(200);

      const keys = await redis.keys(`vehicles:v*:id:${vehicleId}`);
      expect(keys).toHaveLength(1);
    });

    it('serves fresh data after an update invalidates the cache', async () => {
      await api()
        .patch(`/vehicles/${vehicleId}`)
        .set(auth())
        .send({ year: 2021 })
        .expect(200);

      const response = await api()
        .get(`/vehicles/${vehicleId}`)
        .set(auth())
        .expect(200);
      expect(response.body.year).toBe(2021);
    });

    it('does not remove a model that still has vehicles', async () => {
      await api().delete(`/models/${modelId}`).set(auth()).expect(409);
    });

    it('allows changing only the letter case of a brand name', async () => {
      const response = await api()
        .patch(`/brands/${brandId}`)
        .set(auth())
        .send({ name: 'VOLKSWAGEN' })
        .expect(200);

      expect(response.body.name).toBe('VOLKSWAGEN');
    });

    it('removes the vehicle and stops serving it from the cache', async () => {
      await api().delete(`/vehicles/${vehicleId}`).set(auth()).expect(204);
      await api().get(`/vehicles/${vehicleId}`).set(auth()).expect(404);
    });
  });
});
