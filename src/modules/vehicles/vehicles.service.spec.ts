import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { VEHICLES_CACHE_NAMESPACE } from '../../common/cache/cache.constants';
import { CacheService } from '../../common/cache/cache.service';
import { ModelsService } from '../models/models.service';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { FindVehiclesQueryDto } from './dto/find-vehicles-query.dto';
import { Vehicle } from './entities/vehicle.entity';
import { VehiclesService } from './vehicles.service';

describe('VehiclesService', () => {
  let service: VehiclesService;
  let vehiclesRepository: Record<string, jest.Mock>;
  let modelsService: { exists: jest.Mock };
  let cacheService: { getOrSet: jest.Mock; invalidate: jest.Mock };

  const dto: CreateVehicleDto = {
    licensePlate: 'ABC1D23',
    chassis: '9BWZZZ377VT004251',
    renavam: '26542351165',
    year: 2020,
    modelId: 1,
  };
  const existing = (): Vehicle =>
    Object.assign(new Vehicle(), { id: 1, ...dto });

  const query = (values: Partial<FindVehiclesQueryDto>): FindVehiclesQueryDto =>
    Object.assign(new FindVehiclesQueryDto(), values);

  beforeEach(async () => {
    vehiclesRepository = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn().mockResolvedValue(existing()),
      findAndCount: jest.fn().mockResolvedValue([[existing()], 45]),
      create: jest.fn((data: Partial<Vehicle>) => data),
      save: jest.fn().mockResolvedValue(existing()),
      update: jest.fn().mockResolvedValue(undefined),
      remove: jest.fn().mockResolvedValue(undefined),
    };
    modelsService = { exists: jest.fn().mockResolvedValue(true) };
    cacheService = {
      // Behaves like a cache miss: always runs the loader.
      getOrSet: jest.fn(
        (_namespace: string, _key: string, loader: () => Promise<unknown>) =>
          loader(),
      ),
      invalidate: jest.fn().mockResolvedValue(undefined),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        VehiclesService,
        { provide: getRepositoryToken(Vehicle), useValue: vehiclesRepository },
        { provide: ModelsService, useValue: modelsService },
        { provide: CacheService, useValue: cacheService },
      ],
    }).compile();

    service = moduleRef.get(VehiclesService);
  });

  describe('create', () => {
    it('saves the vehicle with the creator and invalidates the cache', async () => {
      await service.create(dto, 7);

      expect(vehiclesRepository.create).toHaveBeenCalledWith({
        ...dto,
        createdById: 7,
      });
      expect(cacheService.invalidate).toHaveBeenCalledWith(
        VEHICLES_CACHE_NAMESPACE,
      );
    });

    it('rejects a model that does not exist with 422', async () => {
      modelsService.exists.mockResolvedValue(false);

      await expect(service.create(dto, 1)).rejects.toThrow(
        UnprocessableEntityException,
      );
      expect(vehiclesRepository.save).not.toHaveBeenCalled();
    });

    it('reports every unique field already in use', async () => {
      vehiclesRepository.find.mockResolvedValue([
        Object.assign(new Vehicle(), {
          id: 2,
          licensePlate: dto.licensePlate,
          chassis: 'OTHERCHASSIS00000',
          renavam: dto.renavam,
        }),
      ]);

      await expect(service.create(dto, 1)).rejects.toThrow(
        new ConflictException(
          'A vehicle with the same licensePlate, renavam already exists',
        ),
      );
      expect(cacheService.invalidate).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('paginates and returns the metadata', async () => {
      const result = await service.findAll(query({ page: 2, limit: 20 }));

      expect(vehiclesRepository.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 20, take: 20 }),
      );
      expect(result.meta).toEqual({
        page: 2,
        limit: 20,
        total: 45,
        totalPages: 3,
      });
    });

    it('filters by brand through the model relation', async () => {
      await service.findAll(query({ brandId: 3 }));

      expect(vehiclesRepository.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({ where: { model: { brandId: 3 } } }),
      );
    });

    it('uses the same cache key regardless of the parameter order', async () => {
      await service.findAll({
        page: 2,
        limit: 20,
        brandId: 1,
      } as FindVehiclesQueryDto);
      await service.findAll({
        brandId: 1,
        year: undefined,
        limit: 20,
        page: 2,
      } as FindVehiclesQueryDto);

      const [first, second] = cacheService.getOrSet.mock.calls.map(
        (call: unknown[]) => call[1],
      );
      expect(first).toBe('list:brandId=1&limit=20&page=2');
      expect(second).toBe(first);
    });
  });

  describe('findOne', () => {
    it('throws NotFoundException when the vehicle does not exist', async () => {
      vehiclesRepository.findOne.mockResolvedValue(null);

      await expect(service.findOne(99)).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('ignores the vehicle itself when checking unique fields', async () => {
      vehiclesRepository.find.mockResolvedValue([existing()]);

      await expect(
        service.update(1, { licensePlate: dto.licensePlate, year: 2021 }),
      ).resolves.toBeDefined();
      expect(vehiclesRepository.update).toHaveBeenCalledWith(1, {
        licensePlate: dto.licensePlate,
        year: 2021,
      });
    });

    it('does not write nor invalidate the cache for an empty update', async () => {
      await service.update(1, {});

      expect(vehiclesRepository.update).not.toHaveBeenCalled();
      expect(cacheService.invalidate).not.toHaveBeenCalled();
    });

    it('checks that the vehicle exists in the database, not in the cache', async () => {
      vehiclesRepository.findOne.mockResolvedValueOnce(null);

      await expect(service.update(99, { year: 2021 })).rejects.toThrow(
        NotFoundException,
      );
      expect(cacheService.getOrSet).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('removes the vehicle and invalidates the cache', async () => {
      await service.remove(1);

      expect(vehiclesRepository.remove).toHaveBeenCalled();
      expect(cacheService.invalidate).toHaveBeenCalledWith(
        VEHICLES_CACHE_NAMESPACE,
      );
    });
  });
});
