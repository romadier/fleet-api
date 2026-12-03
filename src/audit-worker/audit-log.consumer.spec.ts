import { RmqContext } from '@nestjs/microservices';
import { Error as MongooseError, Model } from 'mongoose';
import type { AuditEntry } from '../modules/audit/audit-entry.interface';
import { AuditLogConsumer, RETRY_DELAY_MS } from './audit-log.consumer';
import { AuditLog } from './schemas/audit-log.schema';

describe('AuditLogConsumer', () => {
  const entry = { method: 'GET', path: '/vehicles' } as AuditEntry;
  const message = { content: Buffer.from('{}') };

  let consumer: AuditLogConsumer;
  let auditLogModel: { create: jest.Mock };
  let channel: { ack: jest.Mock; nack: jest.Mock };
  let context: RmqContext;

  beforeEach(() => {
    auditLogModel = { create: jest.fn().mockResolvedValue({}) };
    channel = { ack: jest.fn(), nack: jest.fn() };
    context = {
      getChannelRef: () => channel,
      getMessage: () => message,
    } as unknown as RmqContext;

    consumer = new AuditLogConsumer(
      auditLogModel as unknown as Model<AuditLog>,
    );
    jest.spyOn(consumer['logger'], 'warn').mockImplementation(() => {});
    jest.spyOn(consumer['logger'], 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('stores the entry and acknowledges the message', async () => {
    await consumer.handle(entry, context);

    expect(auditLogModel.create).toHaveBeenCalledWith(entry);
    expect(channel.ack).toHaveBeenCalledWith(message);
    expect(channel.nack).not.toHaveBeenCalled();
  });

  it('discards a malformed entry instead of retrying it forever', async () => {
    auditLogModel.create.mockRejectedValue(new MongooseError.ValidationError());

    await consumer.handle(entry, context);

    expect(channel.nack).toHaveBeenCalledWith(message, false, false);
    expect(channel.ack).not.toHaveBeenCalled();
  });

  it('requeues the message after a delay when MongoDB fails', async () => {
    jest.useFakeTimers();
    auditLogModel.create.mockRejectedValue(new Error('connection refused'));

    const handling = consumer.handle(entry, context);
    await jest.advanceTimersByTimeAsync(RETRY_DELAY_MS - 1);
    expect(channel.nack).not.toHaveBeenCalled();

    await jest.advanceTimersByTimeAsync(1);
    await handling;
    expect(channel.nack).toHaveBeenCalledWith(message, false, true);
    expect(channel.ack).not.toHaveBeenCalled();
  });
});
