import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateVehicleDto } from './create-vehicle.dto';

const validPayload = {
  licensePlate: 'ABC1D23',
  chassis: '9BWZZZ377VT004251',
  renavam: '26542351165',
  year: 2020,
  modelId: 1,
};

async function validatePayload(payload: Record<string, unknown>) {
  const dto = plainToInstance(CreateVehicleDto, payload);
  const errors = await validate(dto);
  return { dto, failedFields: errors.map((error) => error.property) };
}

describe('CreateVehicleDto', () => {
  it('accepts a valid payload', async () => {
    const { failedFields } = await validatePayload(validPayload);

    expect(failedFields).toEqual([]);
  });

  it('normalizes the license plate and chassis before validating', async () => {
    const { dto, failedFields } = await validatePayload({
      ...validPayload,
      licensePlate: ' abc-1d23 ',
      chassis: '9bwzzz377vt004251',
    });

    expect(failedFields).toEqual([]);
    expect(dto.licensePlate).toBe('ABC1D23');
    expect(dto.chassis).toBe('9BWZZZ377VT004251');
  });

  it.each(['ABC1234', 'ABC1D23'])(
    'accepts the license plate format %s',
    async (licensePlate) => {
      const { failedFields } = await validatePayload({
        ...validPayload,
        licensePlate,
      });

      expect(failedFields).toEqual([]);
    },
  );

  it.each([
    ['licensePlate', { licensePlate: 'AB12345' }],
    ['chassis', { chassis: '9BWZZZ377VT00425' }],
    ['chassis', { chassis: '9BWZZZ377VT00425I' }],
    ['renavam', { renavam: '26542351160' }],
    ['year', { year: 1899 }],
    ['modelId', { modelId: 0 }],
  ])('rejects an invalid %s', async (field, override) => {
    const { failedFields } = await validatePayload({
      ...validPayload,
      ...override,
    });

    expect(failedFields).toEqual([field]);
  });
});
