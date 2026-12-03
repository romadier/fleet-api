import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';
import { VEHICLES_CACHE_NAMESPACE } from '../../common/cache/cache.constants';
import { CacheService } from '../../common/cache/cache.service';
import { Paginated } from '../../common/interfaces/paginated.interface';
import { ModelsService } from '../models/models.service';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { FindVehiclesQueryDto } from './dto/find-vehicles-query.dto';
import { UpdateVehicleDto } from './dto/update-vehicle.dto';
import { Vehicle } from './entities/vehicle.entity';

const UNIQUE_FIELDS = ['licensePlate', 'chassis', 'renavam'] as const;
type UniqueFields = Partial<Pick<Vehicle, (typeof UNIQUE_FIELDS)[number]>>;

/** Builds the same key for the same filters, whatever their order in the URL. */
function toCacheKey(query: FindVehiclesQueryDto): string {
  return Object.entries(query)
    .filter(([, value]) => value !== undefined)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${String(value)}`)
    .join('&');
}

@Injectable()
export class VehiclesService {
  constructor(
    @InjectRepository(Vehicle)
    private readonly vehiclesRepository: Repository<Vehicle>,
    private readonly modelsService: ModelsService,
    private readonly cacheService: CacheService,
  ) {}

  async create(dto: CreateVehicleDto, userId: number): Promise<Vehicle> {
    await this.ensureModelExists(dto.modelId);
    await this.ensureUniqueFieldsAreAvailable(dto);

    const vehicle = await this.vehiclesRepository.save(
      this.vehiclesRepository.create({ ...dto, createdById: userId }),
    );
    await this.cacheService.invalidate(VEHICLES_CACHE_NAMESPACE);
    return this.findOne(vehicle.id);
  }

  findAll(query: FindVehiclesQueryDto): Promise<Paginated<Vehicle>> {
    return this.cacheService.getOrSet(
      VEHICLES_CACHE_NAMESPACE,
      `list:${toCacheKey(query)}`,
      () => this.findAllFromDatabase(query),
    );
  }

  findOne(id: number): Promise<Vehicle> {
    return this.cacheService.getOrSet(
      VEHICLES_CACHE_NAMESPACE,
      `id:${id}`,
      () => this.findOneFromDatabase(id),
    );
  }

  private async findAllFromDatabase(
    query: FindVehiclesQueryDto,
  ): Promise<Paginated<Vehicle>> {
    const { page, limit, modelId, brandId, year } = query;

    const where: FindOptionsWhere<Vehicle> = {};
    if (modelId !== undefined) where.modelId = modelId;
    if (year !== undefined) where.year = year;
    if (brandId !== undefined) where.model = { brandId };

    const [data, total] = await this.vehiclesRepository.findAndCount({
      where,
      relations: { model: { brand: true } },
      order: { id: 'ASC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  private async findOneFromDatabase(id: number): Promise<Vehicle> {
    const vehicle = await this.vehiclesRepository.findOne({
      where: { id },
      relations: { model: { brand: true } },
    });
    if (!vehicle) {
      throw new NotFoundException(`Vehicle ${id} not found`);
    }
    return vehicle;
  }

  async update(id: number, dto: UpdateVehicleDto): Promise<Vehicle> {
    await this.findOneFromDatabase(id);

    if (dto.modelId !== undefined) {
      await this.ensureModelExists(dto.modelId);
    }
    await this.ensureUniqueFieldsAreAvailable(dto, id);

    if (Object.keys(dto).length > 0) {
      await this.vehiclesRepository.update(id, dto);
      await this.cacheService.invalidate(VEHICLES_CACHE_NAMESPACE);
    }
    return this.findOne(id);
  }

  async remove(id: number): Promise<void> {
    const vehicle = await this.findOneFromDatabase(id);
    await this.vehiclesRepository.remove(vehicle);
    await this.cacheService.invalidate(VEHICLES_CACHE_NAMESPACE);
  }

  private async ensureModelExists(modelId: number): Promise<void> {
    if (!(await this.modelsService.exists(modelId))) {
      throw new UnprocessableEntityException(`Model ${modelId} does not exist`);
    }
  }

  /**
   * Checks all unique fields in a single query and reports every field
   * already used by another vehicle.
   */
  private async ensureUniqueFieldsAreAvailable(
    values: UniqueFields,
    ignoreId?: number,
  ): Promise<void> {
    const fields = UNIQUE_FIELDS.filter((field) => values[field] !== undefined);
    if (fields.length === 0) {
      return;
    }

    const matches = await this.vehiclesRepository.find({
      where: fields.map((field) => ({ [field]: values[field] })),
    });
    const others = matches.filter((vehicle) => vehicle.id !== ignoreId);

    const taken = fields.filter((field) =>
      others.some((vehicle) => vehicle[field] === values[field]),
    );
    if (taken.length > 0) {
      throw new ConflictException(
        `A vehicle with the same ${taken.join(', ')} already exists`,
      );
    }
  }
}
