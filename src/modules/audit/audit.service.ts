import { Inject, Injectable, Logger } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { AUDIT_CLIENT, AUDIT_LOG_CREATED } from './audit.constants';
import { AuditEntry } from './audit-entry.interface';

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(@Inject(AUDIT_CLIENT) private readonly client: ClientProxy) {}

  /**
   * Publishes the entry to RabbitMQ and returns immediately: the audit worker
   * stores it in MongoDB. A publishing failure is logged and never affects the
   * response.
   */
  /** Rejects when RabbitMQ is unreachable. Used by the readiness check. */
  async connect(): Promise<void> {
    await this.client.connect();
  }

  record(entry: AuditEntry): void {
    this.client.emit(AUDIT_LOG_CREATED, entry).subscribe({
      error: (error: unknown) => {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.warn(`Failed to publish audit log: ${message}`);
      },
    });
  }
}
