import { DataSourceOptions } from 'typeorm';
import { SnakeNamingStrategy } from './snake-naming.strategy';

type EnvReader = <T>(key: string) => T;

export function buildDataSourceOptions(get: EnvReader): DataSourceOptions {
  return {
    namingStrategy: new SnakeNamingStrategy(),
    type: 'mssql',
    host: get<string>('DB_HOST'),
    port: get<number>('DB_PORT'),
    username: get<string>('DB_USERNAME'),
    password: get<string>('DB_PASSWORD'),
    database: get<string>('DB_NAME'),
    options: {
      trustServerCertificate: get<boolean>('DB_TRUST_SERVER_CERTIFICATE'),
      useUTC: true,
    },
    synchronize: false,
  };
}
