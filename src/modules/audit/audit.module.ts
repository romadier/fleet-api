import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditMiddleware } from './audit.middleware';
import { AuditService } from './audit.service';
import { AuditLog, AuditLogSchema } from './schemas/audit-log.schema';

const SECONDS_PER_DAY = 24 * 60 * 60;

@Module({
  imports: [
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        uri: configService.getOrThrow<string>('MONGO_URI'),
        dbName: configService.getOrThrow<string>('MONGO_DB_NAME'),
      }),
    }),
    MongooseModule.forFeatureAsync([
      {
        name: AuditLog.name,
        inject: [ConfigService],
        useFactory: (configService: ConfigService) => {
          const schema = AuditLogSchema.clone();
          // TTL index: MongoDB deletes each log once it is older than the
          // retention period, so the collection does not grow forever.
          schema.index(
            { occurredAt: 1 },
            {
              expireAfterSeconds:
                configService.getOrThrow<number>('AUDIT_RETENTION_DAYS') *
                SECONDS_PER_DAY,
            },
          );
          return schema;
        },
      },
    ]),
  ],
  providers: [AuditService],
})
export class AuditModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(AuditMiddleware).forRoutes('{*path}');
  }
}
