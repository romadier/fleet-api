import { TimestampedEntity } from './timestamped.entity';
import { Column, JoinColumn, ManyToOne } from 'typeorm';
import { User } from '../../modules/users/entities/user.entity';

export abstract class AuditableEntity extends TimestampedEntity {
  @ManyToOne(() => User, { nullable: false, onDelete: 'NO ACTION' })
  @JoinColumn({ name: 'created_by' })
  createdBy: User;

  @Column({ name: 'created_by' })
  createdById: number;
}
