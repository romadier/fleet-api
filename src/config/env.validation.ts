import * as Joi from 'joi';
export const validationSchema = Joi.object({
  PORT: Joi.number().default(3000),
  SWAGGER_ENABLED: Joi.boolean().default(false),
  DB_HOST: Joi.string().default('localhost'),
  DB_PORT: Joi.number().default(1433),
  DB_USERNAME: Joi.string().required(),
  DB_PASSWORD: Joi.string().required(),
  DB_NAME: Joi.string().required(),
  DB_TRUST_SERVER_CERTIFICATE: Joi.boolean().default(false),
  REDIS_HOST: Joi.string().default('localhost'),
  REDIS_PORT: Joi.number().default(6379),
  REDIS_DB: Joi.number().integer().min(0).default(0),
  CACHE_TTL_SECONDS: Joi.number().integer().min(1).default(60),
  MONGO_URI: Joi.string()
    .uri({ scheme: ['mongodb', 'mongodb+srv'] })
    .default('mongodb://localhost:27017'),
  MONGO_DB_NAME: Joi.string().default('fleet_audit'),
  AUDIT_RETENTION_DAYS: Joi.number().integer().min(1).default(90),
  RABBITMQ_HOST: Joi.string().default('localhost'),
  RABBITMQ_PORT: Joi.number().port().default(5672),
  RABBITMQ_USER: Joi.string().required(),
  RABBITMQ_PASSWORD: Joi.string().required(),
  JWT_SECRET: Joi.string().min(32).required(),
  JWT_EXPIRES_IN: Joi.string().default('1h'),
  SEED_USER_PASSWORD: Joi.string().min(8).required(),
});
