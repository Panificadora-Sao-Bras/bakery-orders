import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { Public } from '../common/decorators';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Cheap liveness check that does NOT touch the database: `GET /api/ping`. Use it for uptime
 * pingers and the host's health check. Querying the database every few minutes keeps the Neon
 * compute awake all day (and burns the free compute hours).
 */
@Controller('ping')
export class PingController {
  @Public()
  @Get()
  ping() {
    return { status: 'ok' };
  }
}

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  /** Readiness: also checks the database (this wakes it up, so do not poll it). */
  @Public()
  @Get()
  async check() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: 'ok', database: 'up' };
    } catch {
      throw new ServiceUnavailableException({ status: 'error', database: 'down' });
    }
  }
}
