import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Not } from 'typeorm';
import { VEHICLES_CACHE_NAMESPACE } from '../../common/cache/cache.constants';
import { CacheService } from '../../common/cache/cache.service';
import { Model } from '../models/entities/model.entity';
import { BrandsService } from './brands.service';
import { Brand } from './entities/brand.entity';

describe('BrandsService', () => {
  let service: BrandsService;
  let brandsRepository: Record<string, jest.Mock>;
  let modelsRepository: { existsBy: jest.Mock };
  let cacheService: { invalidate: jest.Mock };

  const fiat = (): Brand =>
    Object.assign(new Brand(), { id: 1, name: 'Fiat', createdById: 1 });

  beforeEach(async () => {
    brandsRepository = {
      existsBy: jest.fn().mockResolvedValue(false),
      findOneBy: jest.fn().mockResolvedValue(fiat()),
      create: jest.fn((data: Partial<Brand>) => data),
      merge: jest.fn((brand: Brand, data: Partial<Brand>) =>
        Object.assign(brand, data),
      ),
      save: jest.fn((brand: Brand) => Promise.resolve(brand)),
      remove: jest.fn().mockResolvedValue(undefined),
    };
    modelsRepository = { existsBy: jest.fn().mockResolvedValue(false) };
    cacheService = { invalidate: jest.fn().mockResolvedValue(undefined) };

    const moduleRef = await Test.createTestingModule({
      providers: [
        BrandsService,
        { provide: getRepositoryToken(Brand), useValue: brandsRepository },
        { provide: getRepositoryToken(Model), useValue: modelsRepository },
        { provide: CacheService, useValue: cacheService },
      ],
    }).compile();

    service = moduleRef.get(BrandsService);
  });

  describe('create', () => {
    it('saves the brand with the authenticated user as creator', async () => {
      await service.create({ name: 'Honda' }, 7);

      expect(brandsRepository.create).toHaveBeenCalledWith({
        name: 'Honda',
        createdById: 7,
      });
      expect(brandsRepository.save).toHaveBeenCalled();
    });

    it('rejects a name that is already in use', async () => {
      brandsRepository.existsBy.mockResolvedValue(true);

      await expect(service.create({ name: 'Fiat' }, 1)).rejects.toThrow(
        ConflictException,
      );
      expect(brandsRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('findOne', () => {
    it('throws NotFoundException when the brand does not exist', async () => {
      brandsRepository.findOneBy.mockResolvedValue(null);

      await expect(service.findOne(99)).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('does not check availability when the name is unchanged', async () => {
      await service.update(1, { name: 'Fiat' });

      expect(brandsRepository.existsBy).not.toHaveBeenCalled();
    });

    it('excludes the brand itself when checking the new name', async () => {
      await service.update(1, { name: 'FIAT' });

      expect(brandsRepository.existsBy).toHaveBeenCalledWith({
        name: 'FIAT',
        id: Not(1),
      });
    });

    it('rejects a new name that is already in use', async () => {
      brandsRepository.existsBy.mockResolvedValue(true);

      await expect(service.update(1, { name: 'Toyota' })).rejects.toThrow(
        ConflictException,
      );
    });

    it('invalidates the vehicles cache, which embeds brand data', async () => {
      await service.update(1, { name: 'Fiat Brasil' });

      expect(cacheService.invalidate).toHaveBeenCalledWith(
        VEHICLES_CACHE_NAMESPACE,
      );
    });
  });

  describe('remove', () => {
    it('rejects removing a brand that has models', async () => {
      modelsRepository.existsBy.mockResolvedValue(true);

      await expect(service.remove(1)).rejects.toThrow(ConflictException);
      expect(brandsRepository.remove).not.toHaveBeenCalled();
    });

    it('removes a brand without models', async () => {
      await service.remove(1);

      expect(brandsRepository.remove).toHaveBeenCalled();
    });
  });
});
