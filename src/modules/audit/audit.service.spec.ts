import { ClientProxy } from '@nestjs/microservices';
import { of, throwError } from 'rxjs';
import { AUDIT_LOG_CREATED } from './audit.constants';
import { AuditEntry } from './audit-entry.interface';
import { AuditService } from './audit.service';

describe('AuditService', () => {
  const entry = { method: 'GET', path: '/vehicles' } as AuditEntry;

  let service: AuditService;
  let client: { emit: jest.Mock };
  let warn: jest.SpyInstance;

  beforeEach(() => {
    client = { emit: jest.fn().mockReturnValue(of(undefined)) };
    service = new AuditService(client as unknown as ClientProxy);
    warn = jest.spyOn(service['logger'], 'warn').mockImplementation(() => {});
  });

  it('publishes the entry to the audit queue', () => {
    service.record(entry);

    expect(client.emit).toHaveBeenCalledWith(AUDIT_LOG_CREATED, entry);
  });

  it('logs a publishing failure instead of throwing', () => {
    client.emit.mockReturnValue(
      throwError(() => new Error('connection refused')),
    );

    expect(() => service.record(entry)).not.toThrow();
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('connection refused'),
    );
  });
});
