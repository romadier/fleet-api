import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { AUDIT_CLIENT } from './audit.constants';
import { AuditMiddleware } from './audit.middleware';
import { AuditService } from './audit.service';
import { buildAuditQueueOptions } from './rabbitmq.options';

@Module({
  imports: [
    ClientsModule.registerAsync([
      {
        name: AUDIT_CLIENT,
        inject: [ConfigService],
        useFactory: (configService: ConfigService) => ({
          transport: Transport.RMQ,
          options: {
            ...buildAuditQueueOptions(configService),
            // Messages are written to disk and survive a RabbitMQ restart.
            persistent: true,
          },
        }),
      },
    ]),
  ],
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(AuditMiddleware)
      // Health checks run every few seconds and would flood the audit log.
      .exclude('health/{*path}')
      .forRoutes('{*path}');
  }
}
