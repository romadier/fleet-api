import { Transform } from 'class-transformer';

/** Uppercases the value and removes spaces and hyphens: "abc-1d23" -> "ABC1D23". */
export const NormalizeCode = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string'
      ? value.replace(/[\s-]/g, '').toUpperCase()
      : value,
  );
