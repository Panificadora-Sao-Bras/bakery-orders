import { Controller, Get, Query, Res, StreamableFile } from '@nestjs/common';
import type { Response } from 'express';
import { Roles } from '../../common/decorators';
import { FiltrosRelatorioDto } from './dto/relatorios.dto';
import { RelatoriosService } from './relatorios.service';

@Roles('ADMIN')
@Controller('relatorios')
export class RelatoriosController {
  constructor(private readonly relatorios: RelatoriosService) {}

  @Get('dashboard')
  dashboard(@Query() filtros: FiltrosRelatorioDto) {
    return this.relatorios.dashboard(filtros);
  }

  @Get('exportacao')
  async exportacao(
    @Query() filtros: FiltrosRelatorioDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { nome, buffer } = await this.relatorios.exportar(filtros);
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${nome}"`,
      'Access-Control-Expose-Headers': 'Content-Disposition',
    });
    return new StreamableFile(buffer);
  }
}
