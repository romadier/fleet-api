import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CacheModule } from '../../common/cache/cache.module';
import { BrandsModule } from '../brands/brands.module';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { Model } from './entities/model.entity';
import { ModelsController } from './models.controller';
import { ModelsService } from './models.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Model, Vehicle]),
    BrandsModule,
    CacheModule,
  ],
  controllers: [ModelsController],
  providers: [ModelsService],
  exports: [ModelsService],
})
export class ModelsModule {}
