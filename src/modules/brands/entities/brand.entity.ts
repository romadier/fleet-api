import { Column, Entity } from 'typeorm';
import { AuditableEntity } from '../../../common/entities/auditable.entity';

@Entity('brands')
export class Brand extends AuditableEntity {
  @Column({ length: 100, unique: true })
  name: string;
}
