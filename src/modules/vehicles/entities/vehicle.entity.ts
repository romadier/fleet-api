import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { AuditableEntity } from '../../../common/entities/auditable.entity';
import { Model } from '../../models/entities/model.entity';

@Entity('vehicles')
export class Vehicle extends AuditableEntity {
  @Column({ length: 7, unique: true })
  licensePlate: string;

  @Column({ length: 17, unique: true })
  chassis: string;

  @Column({ length: 11, unique: true })
  renavam: string;

  @Column({ type: 'smallint' })
  year: number;

  @ManyToOne(() => Model, { nullable: false, onDelete: 'NO ACTION' })
  @JoinColumn()
  model: Model;

  @Column()
  @Index()
  modelId: number;
}
