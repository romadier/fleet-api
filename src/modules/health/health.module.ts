import { Module } from '@nestjs/common';
import { CacheModule } from '../../common/cache/cache.module';
import { AuditModule } from '../audit/audit.module';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';

@Module({
  imports: [CacheModule, AuditModule],
  controllers: [HealthController],
  providers: [HealthService],
})
export class HealthModule {}
