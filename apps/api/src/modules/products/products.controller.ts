import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import type { AuthenticatedUser } from '@orders/shared';
import { CurrentUser, Roles } from '../../common/decorators';
import { ChangePriceDto, CreateProductDto, UpdateProductDto } from './dto/products.dto';
import { ProductsService } from './products.service';

@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  list(@Query('inactive') inactive: string | undefined, @CurrentUser() u: AuthenticatedUser) {
    // DELIVERER only sees active products.
    return this.products.list(u.role === 'ADMIN' && inactive === 'true');
  }

  @Get(':id')
  find(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthenticatedUser) {
    return this.products.find(id, u.role !== 'ADMIN');
  }

  @Roles('ADMIN')
  @Get(':id/prices')
  priceHistory(@Param('id', ParseUUIDPipe) id: string) {
    return this.products.priceHistory(id);
  }

  @Roles('ADMIN')
  @Post()
  create(@Body() dto: CreateProductDto, @CurrentUser() u: AuthenticatedUser) {
    return this.products.create(dto, u.id);
  }

  @Roles('ADMIN')
  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateProductDto) {
    return this.products.update(id, dto);
  }

  @Roles('ADMIN')
  @Post(':id/prices')
  changePrice(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangePriceDto,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    return this.products.changePrice(id, dto, u.id);
  }
}
