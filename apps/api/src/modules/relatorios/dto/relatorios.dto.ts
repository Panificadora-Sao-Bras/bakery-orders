import { createZodDto } from 'nestjs-zod';
import { filtrosRelatorioSchema } from '@pedidos/shared';

export class FiltrosRelatorioDto extends createZodDto(filtrosRelatorioSchema) {}
