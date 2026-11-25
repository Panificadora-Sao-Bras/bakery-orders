import {
  BadRequestException,
  Body,
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { AuthenticatedUser } from '@orders/shared';
import { CurrentUser, Roles } from '../../common/decorators';
import { ImportCommitDto } from './dto/imports.dto';
import { ImportsService } from './imports.service';

@Controller('imports')
export class ImportsController {
  constructor(private readonly imports: ImportsService) {}

  /** Reads and validates the file. Writes nothing. */
  @Roles('ADMIN')
  @Post('spreadsheet/preview')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }))
  preview(@UploadedFile() file?: Express.Multer.File, @Body('customerId') customerId?: string) {
    if (!file) throw new BadRequestException('Envie um arquivo .xlsx ou .csv');
    if (customerId !== undefined && !/^[0-9a-f-]{36}$/i.test(customerId)) {
      throw new BadRequestException('Cliente inválido');
    }
    return this.imports.preview(file, customerId || undefined);
  }

  /** Writes one reviewed sheet (one customer) in a single transaction. */
  @Roles('ADMIN')
  @Post('spreadsheet/commit')
  commit(@Body() dto: ImportCommitDto, @CurrentUser() u: AuthenticatedUser) {
    return this.imports.commit(dto, u);
  }
}
