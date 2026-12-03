import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { setupSwagger } from './config/swagger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // Runs onApplicationShutdown hooks (e.g. closing Redis) on SIGTERM/SIGINT.
  app.enableShutdownHooks();

  const configService = app.get(ConfigService);
  if (configService.getOrThrow<boolean>('SWAGGER_ENABLED')) {
    setupSwagger(app);
  }

  await app.listen(configService.getOrThrow<number>('PORT'));
}
void bootstrap();
