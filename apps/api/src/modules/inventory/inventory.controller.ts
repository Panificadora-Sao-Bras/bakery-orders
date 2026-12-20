import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import type { AuthenticatedUser } from '@orders/shared';
import { CurrentUser, Roles } from '../../common/decorators';
import { AuditService } from '../audit/audit.service';
import { CreateProductionEntryDto } from './dto/inventory.dto';
import { InventoryService } from './inventory.service';

@Roles('ADMIN')
@Controller('inventory')
export class InventoryController {
  constructor(
    private readonly inventory: InventoryService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  list() {
    return this.inventory.list();
  }

  @Get('entries')
  listEntries(
    @Query('productId') productId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.inventory.listEntries(productId, from, to);
  }

  @Post('entries')
  async createEntry(
    @Body() dto: CreateProductionEntryDto,
    @CurrentUser() requester: AuthenticatedUser,
  ) {
    const e = await this.inventory.createEntry(dto, requester.id);
    void this.audit.log({
      user: requester,
      action: 'production_entry.create',
      entity: 'production_entry',
      entityId: e.id,
      details: { productId: dto.productId, quantityProduced: dto.quantityProduced },
    });
    return e;
  }
}
