import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { VEHICLES_CACHE_NAMESPACE } from '../../common/cache/cache.constants';
import { CacheService } from '../../common/cache/cache.service';
import { BrandsService } from '../brands/brands.service';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { CreateModelDto } from './dto/create-model.dto';
import { FindModelsQueryDto } from './dto/find-models-query.dto';
import { UpdateModelDto } from './dto/update-model.dto';
import { Model } from './entities/model.entity';

@Injectable()
export class ModelsService {
  constructor(
    @InjectRepository(Model)
    private readonly modelsRepository: Repository<Model>,
    @InjectRepository(Vehicle)
    private readonly vehiclesRepository: Repository<Vehicle>,
    private readonly brandsService: BrandsService,
    private readonly cacheService: CacheService,
  ) {}

  async create(dto: CreateModelDto, userId: number): Promise<Model> {
    await this.ensureBrandExists(dto.brandId);
    await this.ensureNameIsAvailable(dto.brandId, dto.name);

    const model = await this.modelsRepository.save(
      this.modelsRepository.create({ ...dto, createdById: userId }),
    );
    return this.findOne(model.id);
  }

  findAll({ brandId }: FindModelsQueryDto): Promise<Model[]> {
    return this.modelsRepository.find({
      where: brandId === undefined ? {} : { brandId },
      relations: { brand: true },
      order: { name: 'ASC' },
    });
  }

  async findOne(id: number): Promise<Model> {
    const model = await this.modelsRepository.findOne({
      where: { id },
      relations: { brand: true },
    });
    if (!model) {
      throw new NotFoundException(`Model ${id} not found`);
    }
    return model;
  }

  exists(id: number): Promise<boolean> {
    return this.modelsRepository.existsBy({ id });
  }

  async update(id: number, dto: UpdateModelDto): Promise<Model> {
    const model = await this.findOne(id);
    const brandId = dto.brandId ?? model.brandId;
    const name = dto.name ?? model.name;

    if (brandId !== model.brandId) {
      await this.ensureBrandExists(brandId);
    }
    if (brandId !== model.brandId || name !== model.name) {
      await this.ensureNameIsAvailable(brandId, name, id);
    }

    await this.modelsRepository.update(id, { brandId, name });
    // Vehicles embed their model, so cached vehicles would show stale data.
    await this.cacheService.invalidate(VEHICLES_CACHE_NAMESPACE);
    return this.findOne(id);
  }

  async remove(id: number): Promise<void> {
    const model = await this.findOne(id);

    const hasVehicles = await this.vehiclesRepository.existsBy({
      modelId: id,
    });
    if (hasVehicles) {
      throw new ConflictException(
        `Model ${id} has vehicles and cannot be removed`,
      );
    }

    await this.modelsRepository.remove(model);
  }

  private async ensureBrandExists(brandId: number): Promise<void> {
    if (!(await this.brandsService.exists(brandId))) {
      throw new UnprocessableEntityException(`Brand ${brandId} does not exist`);
    }
  }

  /**
   * The database compares names case-insensitively, so the model being
   * updated is excluded: otherwise renaming "Gol" to "GOL" would conflict
   * with itself.
   */
  private async ensureNameIsAvailable(
    brandId: number,
    name: string,
    ignoreId?: number,
  ): Promise<void> {
    const exists = await this.modelsRepository.existsBy(
      ignoreId === undefined
        ? { brandId, name }
        : { brandId, name, id: Not(ignoreId) },
    );
    if (exists) {
      throw new ConflictException(
        `Model "${name}" already exists for brand ${brandId}`,
      );
    }
  }
}
