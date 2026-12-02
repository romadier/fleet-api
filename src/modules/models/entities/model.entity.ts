import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { AuditableEntity } from '../../../common/entities/auditable.entity';
import { Brand } from '../../brands/entities/brand.entity';

@Entity('models')
@Unique(['brandId', 'name'])
export class Model extends AuditableEntity {
  @Column({ length: 100 })
  name: string;

  @ManyToOne(() => Brand, { nullable: false, onDelete: 'NO ACTION' })
  @JoinColumn()
  brand: Brand;

  @Column()
  brandId: number;
}
