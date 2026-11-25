import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import type { AuthenticatedUser } from '@orders/shared';
import { CurrentUser, Roles } from '../../common/decorators';
import { CreateUserDto, UpdateUserDto } from './dto/users.dto';
import { AuditService } from '../audit/audit.service';
import { UsersService } from './users.service';

@Roles('ADMIN')
@Controller('users')
export class UsersController {
  constructor(
    private readonly users: UsersService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  list(@Query('inactive') inactive?: string) {
    return this.users.list(inactive === 'true');
  }

  @Get(':id')
  find(@Param('id', ParseUUIDPipe) id: string) {
    return this.users.find(id);
  }

  @Post()
  async create(@Body() dto: CreateUserDto, @CurrentUser() requester: AuthenticatedUser) {
    const u = await this.users.create(dto);
    await this.audit.log({
      user: requester,
      action: 'user.create',
      entity: 'user',
      entityId: u.id,
      details: { role: dto.role },
    });
    return u;
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser() requester: AuthenticatedUser,
  ) {
    const u = await this.users.update(id, dto, requester.id);
    const fields = Object.entries(dto)
      .filter(([, v]) => v !== undefined)
      .map(([k]) => k); // e.g. ["role","password"]: names only, never the password
    await this.audit.log({
      user: requester,
      action: 'user.update',
      entity: 'user',
      entityId: id,
      details: { fields },
    });
    return u;
  }
}
