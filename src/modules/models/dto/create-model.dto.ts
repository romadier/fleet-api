import {
  IsInt,
  IsNotEmpty,
  IsPositive,
  IsString,
  MaxLength,
} from 'class-validator';
import { Trim } from '../../../common/transformers/trim.transformer';

export class CreateModelDto {
  /**
   * Model name, unique within its brand.
   * @example Gol
   */
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  /**
   * Id of an existing brand.
   * @example 1
   */
  @IsInt()
  @IsPositive()
  brandId: number;
}
