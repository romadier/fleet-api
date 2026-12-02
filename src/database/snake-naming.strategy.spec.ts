import { snakeCase, SnakeNamingStrategy } from './snake-naming.strategy';

describe('snakeCase', () => {
  it('converts licensePlate to license_plate', () => {
    expect(snakeCase('licensePlate')).toBe('license_plate');
  });
  it('converts createdAt to created_at', () => {
    expect(snakeCase('createdAt')).toBe('created_at');
  });
  it('converts modelID to model_id', () => {
    expect(snakeCase('modelID')).toBe('model_id');
  });
  it('converts Vehicle to vehicle', () => {
    expect(snakeCase('Vehicle')).toBe('vehicle');
  });
});

describe('SnakeNamingStrategy', () => {
  const strategy = new SnakeNamingStrategy();

  it('converts the property name to snake_case when no custom name is given', () => {
    expect(strategy.columnName('licensePlate', '', [])).toBe('license_plate');
  });

  it('keeps the custom name untouched when one is given', () => {
    expect(strategy.columnName('licensePlate', 'RENAVAM', [])).toBe('RENAVAM');
  });

  it('builds the join column name in snake_case', () => {
    expect(strategy.joinColumnName('model', 'id')).toBe('model_id');
  });
});
