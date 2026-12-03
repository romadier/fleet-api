import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../../common/interfaces/authenticated-user.interface';
import { AuditService } from './audit.service';
import { redactSensitiveFields } from './redact';

/**
 * Records every request, including the ones rejected by the JWT guard.
 * A middleware runs before guards, and the "finish" event fires after the
 * response is sent, when the status code and the authenticated user are known.
 */
@Injectable()
export class AuditMiddleware implements NestMiddleware {
  constructor(private readonly auditService: AuditService) {}

  use(request: AuthenticatedRequest, response: Response, next: NextFunction) {
    const startedAt = Date.now();

    response.on('finish', () => {
      this.auditService.record({
        method: request.method,
        path: request.path,
        // The query string is redacted too: a rejected request is still
        // recorded, even if it carried a secret in the URL.
        query: redactSensitiveFields({ ...request.query }) as Record<
          string,
          unknown
        >,
        body: redactSensitiveFields(request.body ?? null),
        statusCode: response.statusCode,
        durationMs: Date.now() - startedAt,
        userId: request.user?.id ?? null,
        ip: request.ip ?? null,
        userAgent: request.get('user-agent') ?? null,
        occurredAt: new Date(startedAt),
      });
    });

    next();
  }
}
