import { TimestampedEntity } from '../../../common/entities/timestamped.entity';

import { ApiHideProperty } from '@nestjs/swagger';
import { Column, Entity } from 'typeorm';

@Entity('users')
class User extends TimestampedEntity {
  @Column({ length: 50, unique: true })
  nickname: string;

  @Column({ length: 100 })
  name: string;

  @Column({ length: 255, unique: true })
  email: string;

  @ApiHideProperty()
  @Column({ length: 255, select: false })
  passwordHash: string;
}

export { User };
