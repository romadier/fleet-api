// Must stay the first import: it points DB_NAME to the test database before
// the data source below reads the environment.
import './setup-env';
import * as bcrypt from 'bcryptjs';
import { AppDataSource, env } from '../src/database/data-source';
import { User } from '../src/modules/users/entities/user.entity';

/**
 * Runs once before all e2e suites: recreates the schema of the test database
 * from the project's migrations and inserts the default user.
 */
export default async function globalSetup(): Promise<void> {
  const databaseName = String(env.DB_NAME);
  if (!databaseName.endsWith('_test')) {
    throw new Error(`Refusing to reset non-test database "${databaseName}"`);
  }

  await AppDataSource.initialize();
  try {
    await AppDataSource.dropDatabase();
    await AppDataSource.runMigrations();
    await AppDataSource.getRepository(User).save({
      nickname: 'aivacol',
      name: 'Aivacol',
      email: 'aivacol@aivacol.com',
      passwordHash: await bcrypt.hash(String(env.SEED_USER_PASSWORD), 4),
    });
  } finally {
    await AppDataSource.destroy();
  }
}
