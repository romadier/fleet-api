import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Not } from 'typeorm';
import { VEHICLES_CACHE_NAMESPACE } from '../../common/cache/cache.constants';
import { CacheService } from '../../common/cache/cache.service';
import { BrandsService } from '../brands/brands.service';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { Model } from './entities/model.entity';
import { ModelsService } from './models.service';

describe('ModelsService', () => {
  let service: ModelsService;
  let modelsRepository: Record<string, jest.Mock>;
  let vehiclesRepository: { existsBy: jest.Mock };
  let brandsService: { exists: jest.Mock };
  let cacheService: { invalidate: jest.Mock };

  const gol = (): Model =>
    Object.assign(new Model(), { id: 1, name: 'Gol', brandId: 1 });

  beforeEach(async () => {
    modelsRepository = {
      existsBy: jest.fn().mockResolvedValue(false),
      findOne: jest.fn().mockResolvedValue(gol()),
      find: jest.fn().mockResolvedValue([]),
      create: jest.fn((data: Partial<Model>) => data),
      save: jest.fn().mockResolvedValue(gol()),
      update: jest.fn().mockResolvedValue(undefined),
      remove: jest.fn().mockResolvedValue(undefined),
    };
    vehiclesRepository = { existsBy: jest.fn().mockResolvedValue(false) };
    brandsService = { exists: jest.fn().mockResolvedValue(true) };
    cacheService = { invalidate: jest.fn().mockResolvedValue(undefined) };

    const moduleRef = await Test.createTestingModule({
      providers: [
        ModelsService,
        { provide: getRepositoryToken(Model), useValue: modelsRepository },
        { provide: getRepositoryToken(Vehicle), useValue: vehiclesRepository },
        { provide: BrandsService, useValue: brandsService },
        { provide: CacheService, useValue: cacheService },
      ],
    }).compile();

    service = moduleRef.get(ModelsService);
  });

  describe('create', () => {
    it('rejects a brand that does not exist with 422', async () => {
      brandsService.exists.mockResolvedValue(false);

      await expect(
        service.create({ name: 'Civic', brandId: 99 }, 1),
      ).rejects.toThrow(UnprocessableEntityException);
      expect(modelsRepository.save).not.toHaveBeenCalled();
    });

    it('rejects a name already used by the same brand', async () => {
      modelsRepository.existsBy.mockResolvedValue(true);

      await expect(
        service.create({ name: 'Gol', brandId: 1 }, 1),
      ).rejects.toThrow(ConflictException);
      expect(modelsRepository.existsBy).toHaveBeenCalledWith({
        brandId: 1,
        name: 'Gol',
      });
    });

    it('saves the model with the authenticated user as creator', async () => {
      await service.create({ name: 'Polo', brandId: 1 }, 7);

      expect(modelsRepository.create).toHaveBeenCalledWith({
        name: 'Polo',
        brandId: 1,
        createdById: 7,
      });
    });
  });

  describe('findAll', () => {
    it('does not filter when no brand is given', async () => {
      await service.findAll({});

      expect(modelsRepository.find).toHaveBeenCalledWith(
        expect.objectContaining({ where: {} }),
      );
    });

    it('filters by brand when one is given', async () => {
      await service.findAll({ brandId: 2 });

      expect(modelsRepository.find).toHaveBeenCalledWith(
        expect.objectContaining({ where: { brandId: 2 } }),
      );
    });
  });

  describe('update', () => {
    it('checks the target brand and the name within it when moving a model', async () => {
      await service.update(1, { brandId: 2 });

      expect(brandsService.exists).toHaveBeenCalledWith(2);
      expect(modelsRepository.existsBy).toHaveBeenCalledWith({
        brandId: 2,
        name: 'Gol',
        id: Not(1),
      });
    });

    it('skips the checks when nothing relevant changes', async () => {
      await service.update(1, { name: 'Gol' });

      expect(brandsService.exists).not.toHaveBeenCalled();
      expect(modelsRepository.existsBy).not.toHaveBeenCalled();
    });

    it('invalidates the vehicles cache, which embeds model data', async () => {
      await service.update(1, { name: 'Gol G8' });

      expect(cacheService.invalidate).toHaveBeenCalledWith(
        VEHICLES_CACHE_NAMESPACE,
      );
    });
  });

  describe('remove', () => {
    it('rejects removing a model that has vehicles', async () => {
      vehiclesRepository.existsBy.mockResolvedValue(true);

      await expect(service.remove(1)).rejects.toThrow(ConflictException);
      expect(modelsRepository.remove).not.toHaveBeenCalled();
    });
  });
});
