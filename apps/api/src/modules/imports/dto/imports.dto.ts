import { createZodDto } from 'nestjs-zod';
import { importCommitSchema } from '@orders/shared';

export class ImportCommitDto extends createZodDto(importCommitSchema) {}
