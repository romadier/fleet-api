import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export const SWAGGER_PATH = 'docs';

/**
 * Serves the interactive API documentation at /docs.
 * The page describes the API contract only (no data), so it is public; it is
 * disabled unless SWAGGER_ENABLED=true, so a production deploy does not expose
 * it by accident.
 */
export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Fleet API')
    .setDescription(
      'Fleet management API. Log in with POST /auth/login, then click ' +
        '"Authorize" and paste the access token.',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  SwaggerModule.setup(
    SWAGGER_PATH,
    app,
    SwaggerModule.createDocument(app, config),
    { swaggerOptions: { persistAuthorization: true } },
  );
}
