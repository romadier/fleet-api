import { ValidateBy, ValidationOptions } from 'class-validator';

export const MIN_VEHICLE_YEAR = 1900;

/**
 * Accepts years from 1900 up to next year (next year's models go on sale
 * before the year starts). The upper bound is computed at validation time,
 * so it stays correct when the application runs across a year change.
 */
export function isValidVehicleYear(value: unknown): boolean {
  const maxYear = new Date().getFullYear() + 1;
  return (
    Number.isInteger(value) &&
    (value as number) >= MIN_VEHICLE_YEAR &&
    (value as number) <= maxYear
  );
}

export const IsVehicleYear = (options?: ValidationOptions) =>
  ValidateBy(
    {
      name: 'isVehicleYear',
      validator: {
        validate: isValidVehicleYear,
        defaultMessage: () =>
          `$property must be an integer between ${MIN_VEHICLE_YEAR} and next year`,
      },
    },
    options,
  );
