import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsPositive } from 'class-validator';

export class FindModelsQueryDto {
  /** Only models of this brand. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  brandId?: number;
}
