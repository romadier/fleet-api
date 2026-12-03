import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsPositive } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class FindVehiclesQueryDto extends PaginationQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  modelId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  brandId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  year?: number;
}
