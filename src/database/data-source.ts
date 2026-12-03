import 'dotenv/config';
import { DataSource } from 'typeorm';
import { validationSchema } from '../config/env.validation';
import { buildDataSourceOptions } from './database.config';

const { error, value } = validationSchema.validate(process.env, {
  allowUnknown: true,
});

if (error) {
  throw new Error(`Invalid environment variables: ${error.message}`);
}

export const env: Record<string, unknown> = value;

export const AppDataSource = new DataSource({
  ...buildDataSourceOptions(<T>(key: string) => env[key] as T),
  entities: [__dirname + '/../**/*.entity{.ts,.js}'],
  migrations: [__dirname + '/migrations/*{.ts,.js}'],
});
