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
  @NormalizeCode()
  @IsString()
  @Matches(LICENSE_PLATE_PATTERN, {
    message: 'licensePlate must follow the format ABC1234 or ABC1D23',
  })
  licensePlate: string;

  @NormalizeCode()
  @IsString()
  @Matches(CHASSIS_PATTERN, {
    message: 'chassis must have 17 characters without the letters I, O and Q',
  })
  chassis: string;

  @Trim()
  @IsString()
  @IsRenavam()
  renavam: string;

  @IsVehicleYear()
  year: number;

  @IsInt()
  @IsPositive()
  modelId: number;
}
