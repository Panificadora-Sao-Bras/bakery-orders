import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuditFilters, AuditPage, AuthenticatedUser } from '@orders/shared';
import { PrismaService } from '../../prisma/prisma.service';

export interface AuditInput {
  user?: Pick<AuthenticatedUser, 'id' | 'login'> | null;
  /** For events without an authenticated user (failed login). */
  userLogin?: string;
  action: string;
  entity?: string;
  entityId?: string;
  /** Ids, counts, field names. NEVER personal data (names, phones, notes). */
  details?: Prisma.InputJsonValue;
}

/**
 * Append-only trail of who did what (LGPD accountability). It never breaks the operation, and
 * callers do NOT await it (`void this.audit.log(...)`): the extra database round trip must not
 * slow the user's request down. It catches its own errors, so a floating promise is safe.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async log(a: AuditInput): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          userId: a.user?.id ?? null,
          userLogin: a.user?.login ?? a.userLogin?.slice(0, 64) ?? null,
          action: a.action,
          entity: a.entity ?? null,
          entityId: a.entityId ?? null,
          ...(a.details !== undefined ? { details: a.details } : {}),
        },
      });
    } catch {
      this.logger.error(`Nao foi possivel gravar a auditoria (${a.action})`);
    }
  }

  async list(f: AuditFilters): Promise<AuditPage> {
    const where: Prisma.AuditLogWhereInput = f.entity ? { entity: f.entity } : {};
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        orderBy: [
          {
            when: { createdAt: f.sortDir },
            who: { userLogin: { sort: f.sortDir, nulls: 'last' as const } },
            what: { action: f.sortDir },
          }[f.sortBy],
          { createdAt: 'desc' },
        ],
        skip: (f.page - 1) * f.pageSize,
        take: f.pageSize,
      }),
    ]);
    return {
      items: rows.map((r) => ({
        id: r.id,
        createdAt: r.createdAt.toISOString(),
        userLogin: r.userLogin,
        action: r.action,
        entity: r.entity,
        entityId: r.entityId,
        details: (r.details as Record<string, unknown> | null) ?? null,
      })),
      total,
      page: f.page,
      pageSize: f.pageSize,
    };
  }
}
