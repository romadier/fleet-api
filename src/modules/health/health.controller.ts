import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { LivenessDto, ReadinessDto } from './dto/health.dto';
import { HealthService } from './health.service';

/**
 * Public on purpose: orchestrators call these routes without a token. The
 * responses only say "up" or "down", with no versions, hosts or data.
 */
@ApiTags('health')
@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  /**
   * Liveness: the process answers HTTP. It checks no dependency, so a database
   * outage does not make the orchestrator restart every API container.
   */
  @Get('live')
  live(): LivenessDto {
    return { status: 'ok' };
  }

  /** Readiness: 503 only when the database, the one required dependency, is down. */
  @Get('ready')
  @ApiServiceUnavailableResponse({
    description: 'The database is unreachable',
    type: ReadinessDto,
  })
  async ready(): Promise<ReadinessDto> {
    const report = await this.healthService.checkReadiness();
    if (report.status === 'unavailable') {
      throw new ServiceUnavailableException(report);
    }
    return report;
  }
}
