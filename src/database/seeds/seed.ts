import { readFileSync } from 'fs';
import { resolve } from 'path';
import * as bcrypt from 'bcryptjs';
import { EntityManager } from 'typeorm';
import { AppDataSource, env } from '../data-source';
import { User } from '../../modules/users/entities/user.entity';
import { Brand } from '../../modules/brands/entities/brand.entity';
import { Model } from '../../modules/models/entities/model.entity';
import { Vehicle } from '../../modules/vehicles/entities/vehicle.entity';

const DEFAULT_USER = {
  nickname: 'aivacol',
  name: 'Aivacol',
  email: 'aivacol@aivacol.com',
};
const BCRYPT_ROUNDS = 10;

interface SeedVehicle {
  licensePlate: string;
  chassis: string;
  renavam: string;
  year: number;
  brand: string;
  model: string;
}

interface SeedSummary {
  created: Record<string, number>;
  skipped: Record<string, number>;
}

function loadSeedVehicles(): SeedVehicle[] {
  const filePath = resolve(process.cwd(), 'seed_vehicles.json');
  return JSON.parse(readFileSync(filePath, 'utf-8')) as SeedVehicle[];
}

function count(
  summary: SeedSummary,
  entity: string,
  wasCreated: boolean,
): void {
  const bucket = wasCreated ? summary.created : summary.skipped;
  bucket[entity] = (bucket[entity] ?? 0) + 1;
}

async function seedUser(
  manager: EntityManager,
  summary: SeedSummary,
): Promise<User> {
  const existing = await manager.findOneBy(User, {
    nickname: DEFAULT_USER.nickname,
  });
  if (existing) {
    count(summary, 'users', false);
    return existing;
  }

  const passwordHash = await bcrypt.hash(
    env.SEED_USER_PASSWORD as string,
    BCRYPT_ROUNDS,
  );
  const user = await manager.save(
    manager.create(User, { ...DEFAULT_USER, passwordHash }),
  );
  count(summary, 'users', true);
  return user;
}

async function seedVehicles(
  manager: EntityManager,
  user: User,
  items: SeedVehicle[],
  summary: SeedSummary,
): Promise<void> {
  const brands = new Map<string, Brand>();
  const models = new Map<string, Model>();

  for (const item of items) {
    let brand: Brand | null | undefined = brands.get(item.brand);
    if (!brand) {
      brand = await manager.findOneBy(Brand, { name: item.brand });
      count(summary, 'brands', !brand);
      brand ??= await manager.save(
        manager.create(Brand, { name: item.brand, createdById: user.id }),
      );
      brands.set(item.brand, brand);
    }

    const modelKey = `${brand.id}:${item.model}`;
    let model: Model | null | undefined = models.get(modelKey);
    if (!model) {
      model = await manager.findOneBy(Model, {
        brandId: brand.id,
        name: item.model,
      });
      count(summary, 'models', !model);
      model ??= await manager.save(
        manager.create(Model, {
          name: item.model,
          brandId: brand.id,
          createdById: user.id,
        }),
      );
      models.set(modelKey, model);
    }

    const exists = await manager.existsBy(Vehicle, {
      licensePlate: item.licensePlate,
    });
    count(summary, 'vehicles', !exists);
    if (!exists) {
      await manager.save(
        manager.create(Vehicle, {
          licensePlate: item.licensePlate,
          chassis: item.chassis,
          renavam: item.renavam,
          year: item.year,
          modelId: model.id,
          createdById: user.id,
        }),
      );
    }
  }
}

async function run(): Promise<void> {
  const summary: SeedSummary = { created: {}, skipped: {} };

  await AppDataSource.initialize();
  try {
    await AppDataSource.transaction(async (manager) => {
      const user = await seedUser(manager, summary);
      await seedVehicles(manager, user, loadSeedVehicles(), summary);
    });
    console.log('Seed completed.');
    console.log('Created:', summary.created);
    console.log('Skipped:', summary.skipped);
  } finally {
    await AppDataSource.destroy();
  }
}

run().catch((error: unknown) => {
  console.error('Seed failed:', error);
  process.exit(1);
});
