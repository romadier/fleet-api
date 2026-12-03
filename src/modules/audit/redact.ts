export const REDACTED = '[REDACTED]';

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordhash',
  'token',
  'accesstoken',
  'authorization',
]);

/**
 * Returns a copy of the value with every sensitive field replaced by
 * "[REDACTED]", at any depth, so secrets never reach the audit log.
 */
export function redactSensitiveFields(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(redactSensitiveFields);
  }
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, field]) => [
        key,
        SENSITIVE_KEYS.has(key.toLowerCase())
          ? REDACTED
          : redactSensitiveFields(field),
      ]),
    );
  }
  return value;
}
