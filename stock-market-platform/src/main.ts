import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { json, urlencoded } from 'express';
import { AppModule } from './app.module';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { RequestTimeoutInterceptor } from './common/interceptors/request-timeout.interceptor';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bodyParser: false });

  // Global prefix
  app.setGlobalPrefix('api/v1');

  const config = app.get(ConfigService);
  const bodyLimit = config.getOrThrow<string>('REQUEST_BODY_LIMIT');
  app.use(json({ limit: bodyLimit }));
  app.use(urlencoded({ extended: true, limit: bodyLimit }));

  // Global pipes: validate all DTOs
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Global interceptors
  app.useGlobalInterceptors(
    new LoggingInterceptor(),
    new RequestTimeoutInterceptor(Number(config.getOrThrow<string>('REQUEST_TIMEOUT_MS'))),
    new TransformInterceptor(),
  );

  // Global exception filter
  app.useGlobalFilters(new AllExceptionsFilter());

  // CORS
  app.enableCors();

  const port = Number(config.getOrThrow<string>('PORT'));
  await app.listen(port);
  console.log(`Stock Market Platform running on http://localhost:${port}/api/v1`);
}

void bootstrap();
