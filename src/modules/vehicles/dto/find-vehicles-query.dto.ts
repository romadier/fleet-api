import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsPositive } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class FindVehiclesQueryDto extends PaginationQueryDto {
  /** Only vehicles of this model. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  modelId?: number;

  /** Only vehicles whose model belongs to this brand. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  brandId?: number;

  /** Only vehicles of this year. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  year?: number;
}
