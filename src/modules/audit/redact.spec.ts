import { REDACTED, redactSensitiveFields } from './redact';

describe('redactSensitiveFields', () => {
  it('replaces sensitive fields and keeps the others', () => {
    expect(
      redactSensitiveFields({ nickname: 'aivacol', password: 'secret' }),
    ).toEqual({ nickname: 'aivacol', password: REDACTED });
  });

  it('matches sensitive keys regardless of case', () => {
    expect(redactSensitiveFields({ AccessToken: 'abc' })).toEqual({
      AccessToken: REDACTED,
    });
  });

  it('redacts nested objects and arrays', () => {
    expect(
      redactSensitiveFields({ users: [{ name: 'a', passwordHash: 'h' }] }),
    ).toEqual({ users: [{ name: 'a', passwordHash: REDACTED }] });
  });

  it('does not change the original object', () => {
    const body = { password: 'secret' };

    redactSensitiveFields(body);

    expect(body.password).toBe('secret');
  });

  it('returns primitive values untouched', () => {
    expect(redactSensitiveFields(undefined)).toBeUndefined();
    expect(redactSensitiveFields('text')).toBe('text');
  });
});
