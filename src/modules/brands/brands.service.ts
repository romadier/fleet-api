import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { VEHICLES_CACHE_NAMESPACE } from '../../common/cache/cache.constants';
import { CacheService } from '../../common/cache/cache.service';
import { Model } from '../models/entities/model.entity';
import { CreateBrandDto } from './dto/create-brand.dto';
import { UpdateBrandDto } from './dto/update-brand.dto';
import { Brand } from './entities/brand.entity';

@Injectable()
export class BrandsService {
  constructor(
    @InjectRepository(Brand)
    private readonly brandsRepository: Repository<Brand>,
    @InjectRepository(Model)
    private readonly modelsRepository: Repository<Model>,
    private readonly cacheService: CacheService,
  ) {}

  async create(dto: CreateBrandDto, userId: number): Promise<Brand> {
    await this.ensureNameIsAvailable(dto.name);

    return this.brandsRepository.save(
      this.brandsRepository.create({ ...dto, createdById: userId }),
    );
  }

  findAll(): Promise<Brand[]> {
    return this.brandsRepository.find({ order: { name: 'ASC' } });
  }

  async findOne(id: number): Promise<Brand> {
    const brand = await this.brandsRepository.findOneBy({ id });
    if (!brand) {
      throw new NotFoundException(`Brand ${id} not found`);
    }
    return brand;
  }

  exists(id: number): Promise<boolean> {
    return this.brandsRepository.existsBy({ id });
  }

  async update(id: number, dto: UpdateBrandDto): Promise<Brand> {
    const brand = await this.findOne(id);

    if (dto.name !== undefined && dto.name !== brand.name) {
      await this.ensureNameIsAvailable(dto.name, id);
    }

    const updated = await this.brandsRepository.save(
      this.brandsRepository.merge(brand, dto),
    );
    // Vehicles embed their model's brand, so cached vehicles would show stale data.
    await this.cacheService.invalidate(VEHICLES_CACHE_NAMESPACE);
    return updated;
  }

  async remove(id: number): Promise<void> {
    const brand = await this.findOne(id);

    const hasModels = await this.modelsRepository.existsBy({ brandId: id });
    if (hasModels) {
      throw new ConflictException(
        `Brand ${id} has models and cannot be removed`,
      );
    }

    await this.brandsRepository.remove(brand);
  }

  /**
   * The database compares names case-insensitively, so the brand being
   * updated is excluded: otherwise renaming "Fiat" to "FIAT" would conflict
   * with itself.
   */
  private async ensureNameIsAvailable(
    name: string,
    ignoreId?: number,
  ): Promise<void> {
    const exists = await this.brandsRepository.existsBy(
      ignoreId === undefined ? { name } : { name, id: Not(ignoreId) },
    );
    if (exists) {
      throw new ConflictException(`Brand "${name}" already exists`);
    }
  }
}
