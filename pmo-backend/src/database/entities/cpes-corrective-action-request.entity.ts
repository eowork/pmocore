import {
  Entity,
  PrimaryKey,
  Property,
  ManyToOne,
  OneToMany,
  Collection,
  Enum,
} from '@mikro-orm/core';

import { CpesEvaluation } from './cpes-evaluation.entity';
import { CorrectiveActionRequestItem } from './cpes-corrective-action-request-item.entity';
import { User } from './user.entity';
import { CorrectiveActionStatus } from '../../cpes/enums';
import { CorrectiveActionRequestRepository } from '../../cpes/repository/corrective-action-request.repository';

@Entity({
  tableName: 'cpes_corrective_action_requests',
  repository: () => CorrectiveActionRequestRepository,
})
export class CorrectiveActionRequest {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @ManyToOne(() => CpesEvaluation)
  cpes!: CpesEvaluation;

  @Property({ length: 100, unique: true })
  carNumber!: string;

  @Property({ length: 100, nullable: true })
  externalId?: string;

  @Property({ columnType: 'date' })
  dateIssued!: Date;

  @Enum({
    items: () => CorrectiveActionStatus,
    default: CorrectiveActionStatus.OPEN,
  })
  status: CorrectiveActionStatus = CorrectiveActionStatus.OPEN;

  // users.id. Column stays issued_by_id.
  @ManyToOne(() => User)
  issuedBy!: User;

  @OneToMany(() => CorrectiveActionRequestItem, (item) => item.car)
  items = new Collection<CorrectiveActionRequestItem>(this);

  @Property({ defaultRaw: 'NOW()', columnType: 'timestamptz' })
  createdAt: Date = new Date();

  @Property({
    defaultRaw: 'NOW()',
    columnType: 'timestamptz',
    onUpdate: () => new Date(),
  })
  updatedAt: Date = new Date();
}
