import { isValidVehicleYear, MIN_VEHICLE_YEAR } from './vehicle-year.validator';

describe('isValidVehicleYear', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-06-15T12:00:00Z'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('accepts the minimum year, the current year and the next year', () => {
    expect(isValidVehicleYear(MIN_VEHICLE_YEAR)).toBe(true);
    expect(isValidVehicleYear(2026)).toBe(true);
    expect(isValidVehicleYear(2027)).toBe(true);
  });

  it('rejects years outside the allowed range', () => {
    expect(isValidVehicleYear(MIN_VEHICLE_YEAR - 1)).toBe(false);
    expect(isValidVehicleYear(2028)).toBe(false);
  });

  it('computes the upper bound at validation time', () => {
    jest.setSystemTime(new Date('2027-01-02T12:00:00Z'));

    expect(isValidVehicleYear(2028)).toBe(true);
  });

  it('rejects non-integer values', () => {
    expect(isValidVehicleYear(2020.5)).toBe(false);
    expect(isValidVehicleYear('2020')).toBe(false);
  });
});
