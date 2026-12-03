import { isValidRenavam } from './renavam.validator';

describe('isValidRenavam', () => {
  it.each(['26542351165', '75255341921', '00000000019'])(
    'accepts %s, whose check digit is correct',
    (renavam) => {
      expect(isValidRenavam(renavam)).toBe(true);
    },
  );

  it('rejects a RENAVAM with a wrong check digit', () => {
    expect(isValidRenavam('26542351160')).toBe(false);
  });

  it.each([
    ['too short', '2654235116'],
    ['too long', '265423511650'],
    ['with letters', '2654235116A'],
    ['with separators', '2654235116-5'],
  ])('rejects a value %s', (_case, renavam) => {
    expect(isValidRenavam(renavam)).toBe(false);
  });

  it('rejects values that are not strings', () => {
    expect(isValidRenavam(26542351165)).toBe(false);
    expect(isValidRenavam(undefined)).toBe(false);
  });
});
