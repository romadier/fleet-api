import { ConfigService } from '@nestjs/config';
import { RmqOptions } from '@nestjs/microservices';
import { AUDIT_QUEUE } from './audit.constants';

/**
 * Connection and queue settings shared by the publisher (API) and the
 * consumer (audit worker), so both always agree on the same queue.
 */
export function buildAuditQueueOptions(
  configService: ConfigService,
): NonNullable<RmqOptions['options']> {
  const user = encodeURIComponent(
    configService.getOrThrow<string>('RABBITMQ_USER'),
  );
  const password = encodeURIComponent(
    configService.getOrThrow<string>('RABBITMQ_PASSWORD'),
  );
  const host = configService.getOrThrow<string>('RABBITMQ_HOST');
  const port = configService.getOrThrow<number>('RABBITMQ_PORT');

  return {
    urls: [`amqp://${user}:${password}@${host}:${port}`],
    queue: AUDIT_QUEUE,
    // The queue survives a RabbitMQ restart.
    queueOptions: { durable: true },
  };
}
