import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import { AppModule } from './app.module';
import { isOriginAllowed } from './common/security/cors-origin';
import { RATE_LIMIT_RULES, buildRateLimiter } from './common/security/rate-limits';
import { applyUploadHeaders } from './common/security/upload-headers';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.set('trust proxy', 1);

  app.setGlobalPrefix('api');

  const isProduction = process.env.NODE_ENV === 'production';
  const rawOrigins = process.env.ALLOWED_ORIGINS || '';
  const allowedOrigins = rawOrigins.split(',').map((o) => o.trim()).filter(Boolean);
  if (allowedOrigins.length === 0 && isProduction) {
    logger.warn('ALLOWED_ORIGINS is not set: any website may call this API from a browser. Set it to your frontend URL(s).');
  }

  app.enableCors({
    origin: (origin, callback) => {
      callback(null, isOriginAllowed(origin, allowedOrigins, isProduction));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
  });

  // Brute-force and spam limits (per client IP; `trust proxy` is set above).
  for (const rule of RATE_LIMIT_RULES) {
    app.use(rule.path, buildRateLimiter(rule));
  }

  // Global ValidationPipe — safely transform without stripping undecorated fields
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: false,
      transform: true,
      transformOptions: { enableImplicitConversion: true }
    })
  );

  // Serve uploaded images statically
  app.useStaticAssets(join(__dirname, '..', 'uploads'), {
    prefix: '/uploads/',
    setHeaders: (res, filePath) => applyUploadHeaders(res, filePath)
  });

  const port = Number(process.env.PORT) || 4000;
  await app.listen(port, '0.0.0.0');

  logger.log(`🌿 Toza Hudud Backend running at: http://localhost:${port}/api`);
}

bootstrap();
