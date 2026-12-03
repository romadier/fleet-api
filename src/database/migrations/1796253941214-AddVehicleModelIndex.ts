import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddVehicleModelIndex1796253941214 implements MigrationInterface {
  name = 'AddVehicleModelIndex1796253941214';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE INDEX "IDX_c4fe98a2147b08df1ab56df531" ON "vehicles" ("model_id") `,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "IDX_c4fe98a2147b08df1ab56df531" ON "vehicles"`,
    );
  }
}
