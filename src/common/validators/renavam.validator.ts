import { ValidateBy, ValidationOptions } from 'class-validator';

const RENAVAM_WEIGHTS = [3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

/**
 * Validates an 11-digit RENAVAM: the last digit must match the check digit
 * computed from the first ten with the official weights.
 */
export function isValidRenavam(value: unknown): boolean {
  if (typeof value !== 'string' || !/^\d{11}$/.test(value)) {
    return false;
  }

  const digits = [...value].map(Number);
  const sum = RENAVAM_WEIGHTS.reduce(
    (total, weight, index) => total + weight * digits[index],
    0,
  );
  const checkDigit = (sum * 10) % 11;

  return (checkDigit === 10 ? 0 : checkDigit) === digits[10];
}

export const IsRenavam = (options?: ValidationOptions) =>
  ValidateBy(
    {
      name: 'isRenavam',
      validator: {
        validate: isValidRenavam,
        defaultMessage: () =>
          '$property must be a valid RENAVAM (11 digits with a valid check digit)',
      },
    },
    options,
  );
