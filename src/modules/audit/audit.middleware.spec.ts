import { EventEmitter } from 'events';
import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../../common/interfaces/authenticated-user.interface';
import { AuditMiddleware } from './audit.middleware';
import { AuditService } from './audit.service';
import { REDACTED } from './redact';

describe('AuditMiddleware', () => {
  let middleware: AuditMiddleware;
  let auditService: { record: jest.Mock };
  let response: EventEmitter & { statusCode: number };
  let next: jest.Mock;

  const request = (overrides: Partial<AuthenticatedRequest> = {}) =>
    ({
      method: 'POST',
      path: '/auth/login',
      query: {},
      body: {},
      ip: '127.0.0.1',
      get: () => 'jest',
      ...overrides,
    }) as unknown as AuthenticatedRequest;

  beforeEach(() => {
    auditService = { record: jest.fn() };
    middleware = new AuditMiddleware(auditService as unknown as AuditService);
    response = Object.assign(new EventEmitter(), { statusCode: 200 });
    next = jest.fn();
  });

  const run = (req: AuthenticatedRequest) =>
    middleware.use(
      req,
      response as unknown as Response,
      next as unknown as NextFunction,
    );

  it('calls next without waiting for the response', () => {
    run(request());

    expect(next).toHaveBeenCalled();
    expect(auditService.record).not.toHaveBeenCalled();
  });

  it('records the request with the final status once the response is sent', () => {
    run(request({ user: { id: 1, nickname: 'aivacol' } }));
    response.statusCode = 201;
    response.emit('finish');

    expect(auditService.record).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        path: '/auth/login',
        statusCode: 201,
        userId: 1,
      }),
    );
  });

  it('redacts secrets in both the body and the query string', () => {
    run(
      request({
        body: { nickname: 'aivacol', password: 'secret' },
        query: { token: 'abc', page: '1' },
      }),
    );
    response.emit('finish');

    expect(auditService.record).toHaveBeenCalledWith(
      expect.objectContaining({
        body: { nickname: 'aivacol', password: REDACTED },
        query: { token: REDACTED, page: '1' },
      }),
    );
  });

  it('records anonymous requests with a null user', () => {
    run(request());
    response.statusCode = 401;
    response.emit('finish');

    expect(auditService.record).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 401, userId: null }),
    );
  });
});
