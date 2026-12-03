import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { Trim } from '../../../common/transformers/trim.transformer';

export class CreateBrandDto {
  /**
   * Unique brand name, case-insensitive.
   * @example Volkswagen
   */
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;
}
