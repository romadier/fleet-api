import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AsyncMicroserviceOptions, Transport } from '@nestjs/microservices';
import { AuditWorkerModule } from './audit-worker/audit-worker.module';
import { buildAuditQueueOptions } from './modules/audit/rabbitmq.options';

/**
 * Audit worker: a separate process that consumes the audit queue and stores
 * each entry in MongoDB. The API never connects to MongoDB.
 */
async function bootstrap() {
  const worker = await NestFactory.createMicroservice<AsyncMicroserviceOptions>(
    AuditWorkerModule,
    {
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        transport: Transport.RMQ,
        options: {
          ...buildAuditQueueOptions(configService),
          // Messages are acknowledged manually, only after being stored.
          noAck: false,
          // At most 10 unacknowledged messages are delivered at a time.
          prefetchCount: 10,
        },
      }),
    },
  );
  worker.enableShutdownHooks();
  await worker.listen();
}
void bootstrap();
