import 'dotenv/config';

// The e2e tests run against an isolated database and Redis logical database,
// so they never touch development data. Variables are set before the
// application loads; ConfigModule keeps values that already exist.
const databaseName = process.env.DB_NAME ?? 'fleet';
process.env.DB_NAME = databaseName.endsWith('_test')
  ? databaseName
  : `${databaseName}_test`;
process.env.REDIS_DB = '1';
process.env.MONGO_DB_NAME = `${process.env.MONGO_DB_NAME ?? 'fleet_audit'}_test`;
