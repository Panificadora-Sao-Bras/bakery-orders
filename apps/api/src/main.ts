import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import type { Env } from './config/env';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  // Security headers (and hides "X-Powered-By: Express"). This API only serves JSON.
  app.use(helmet());
  app.setGlobalPrefix('api');
  app.enableCors({ origin: config.get('WEB_ORIGIN') });
  app.enableShutdownHooks();

  await app.listen(config.get('PORT'));
}

void bootstrap();
