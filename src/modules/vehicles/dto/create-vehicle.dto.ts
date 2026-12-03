import { IsInt, IsPositive, IsString, Matches } from 'class-validator';
import { NormalizeCode } from '../../../common/transformers/normalize.transformer';
import { Trim } from '../../../common/transformers/trim.transformer';
import { IsRenavam } from '../../../common/validators/renavam.validator';
import { IsVehicleYear } from '../../../common/validators/vehicle-year.validator';

// Old format (ABC1234) and Mercosul (ABC1D23) differ only in the 5th character.
const LICENSE_PLATE_PATTERN = /^[A-Z]{3}\d[A-Z0-9]\d{2}$/;
// VIN: 17 characters, letters I, O and Q are not allowed.
const CHASSIS_PATTERN = /^[A-HJ-NPR-Z0-9]{17}$/;

export class CreateVehicleDto {
  /**
   * Old (ABC1234) or Mercosul (ABC1D23) format. Spaces and hyphens are
   * removed and letters uppercased before validation.
   * @example ABC1D23
   */
  @NormalizeCode()
  @IsString()
  @Matches(LICENSE_PLATE_PATTERN, {
    message: 'licensePlate must follow the format ABC1234 or ABC1D23',
  })
  licensePlate: string;

  /**
   * VIN with 17 characters, without the letters I, O and Q.
   * @example 9BWZZZ377VT004251
   */
  @NormalizeCode()
  @IsString()
  @Matches(CHASSIS_PATTERN, {
    message: 'chassis must have 17 characters without the letters I, O and Q',
  })
  chassis: string;

  /**
   * 11 digits with a valid check digit.
   * @example 26542351165
   */
  @Trim()
  @IsString()
  @IsRenavam()
  renavam: string;

  /**
   * From 1900 up to next year.
   * @example 2024
   */
  @IsVehicleYear()
  year: number;

  /**
   * Id of an existing model.
   * @example 1
   */
  @IsInt()
  @IsPositive()
  modelId: number;
}
