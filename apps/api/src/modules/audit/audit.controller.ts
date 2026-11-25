import { Controller, Get, Query } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import { auditFiltersSchema } from '@orders/shared';
import { Roles } from '../../common/decorators';
import { AuditService } from './audit.service';

class AuditFiltersDto extends createZodDto(auditFiltersSchema) {}

@Roles('ADMIN')
@Controller('audit')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  list(@Query() filters: AuditFiltersDto) {
    return this.audit.list(filters);
  }
}
