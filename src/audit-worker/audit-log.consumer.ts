import { Controller, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Ctx, EventPattern, Payload, RmqContext } from '@nestjs/microservices';
import type { Channel, Message } from 'amqplib';
import { Error as MongooseError, Model } from 'mongoose';
import { AUDIT_LOG_CREATED } from '../modules/audit/audit.constants';
import type { AuditEntry } from '../modules/audit/audit-entry.interface';
import { AuditLog } from './schemas/audit-log.schema';

export const RETRY_DELAY_MS = 5000;

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

@Controller()
export class AuditLogConsumer {
  private readonly logger = new Logger(AuditLogConsumer.name);

  constructor(
    @InjectModel(AuditLog.name)
    private readonly auditLogModel: Model<AuditLog>,
  ) {}

  /**
   * Acknowledges a message only after it is stored, so nothing is lost if
   * MongoDB is down: the message goes back to the queue and is retried.
   */
  @EventPattern(AUDIT_LOG_CREATED)
  async handle(
    @Payload() entry: AuditEntry,
    // NestJS 12 types the extra handler arguments as `unknown`.
    @Ctx() context: unknown,
  ): Promise<void> {
    const rmqContext = context as RmqContext;
    const channel = rmqContext.getChannelRef() as Channel;
    const message = rmqContext.getMessage() as Message;

    try {
      await this.auditLogModel.create(entry);
      channel.ack(message);
    } catch (error) {
      if (error instanceof MongooseError.ValidationError) {
        // Retrying a malformed message would fail forever: discard it.
        this.logger.error(`Discarding invalid audit log: ${error.message}`);
        channel.nack(message, false, false);
        return;
      }

      const reason = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Failed to store audit log, retrying in ${RETRY_DELAY_MS} ms: ${reason}`,
      );
      // Waiting before requeueing avoids a tight retry loop while MongoDB is down.
      await delay(RETRY_DELAY_MS);
      channel.nack(message, false, true);
    }
  }
}
