import {
  Check,
  Entity,
  Enum,
  ManyToOne,
  PrimaryKey,
  Property,
} from '@mikro-orm/core';

import { CorrectiveActionRequest } from './cpes-corrective-action-request.entity';
import { CpesWorkmanshipAssessment } from './cpes-workmanship-assessment.entity';
import { CpesMaterialAssessment } from './cpes-material-assessment.entity';
import { User } from './user.entity';
import { CorrectiveActionItemStatus } from '../../cpes/enums';
import { CorrectiveActionRequestItemRepository } from '../../cpes/repository/corrective-action-request-item.repository';

// An item targets exactly one assessment: either a workmanship one or a material one.
@Entity({
  tableName: 'cpes_corrective_action_request_items',
  repository: () => CorrectiveActionRequestItemRepository,
})
@Check({
  name: 'cpes_corrective_action_request_items_single_target_check',
  expression:
    '(workmanship_assessment_id IS NOT NULL) <> (material_assessment_id IS NOT NULL)',
})
export class CorrectiveActionRequestItem {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @ManyToOne(() => CorrectiveActionRequest)
  car!: CorrectiveActionRequest;

  @ManyToOne(() => CpesWorkmanshipAssessment, { nullable: true })
  workmanshipAssessment?: CpesWorkmanshipAssessment;

  @ManyToOne(() => CpesMaterialAssessment, { nullable: true })
  materialAssessment?: CpesMaterialAssessment;

  @Property({ type: 'text' })
  findings!: string;

  @Property({ type: 'text' })
  recommendation!: string;

  @Property({ length: 255, nullable: true })
  location?: string;

  @Property({ columnType: 'date', nullable: true })
  proposedCorrectiveDate?: Date;

  @Property({ type: 'text', nullable: true })
  correctiveActionTaken?: string;

  @Property({ type: 'text', nullable: true })
  verificationRemarks?: string;

  @Enum({
    items: () => CorrectiveActionItemStatus,
    default: CorrectiveActionItemStatus.OPEN,
  })
  status: CorrectiveActionItemStatus = CorrectiveActionItemStatus.OPEN;

  // users.id. Column stays verified_by_id; null until the item is verified.
  @ManyToOne(() => User, { nullable: true })
  verifiedBy?: User;

  @Property({ columnType: 'timestamptz', nullable: true })
  verifiedAt?: Date;

  @Property({ defaultRaw: 'NOW()', columnType: 'timestamptz' })
  createdAt: Date = new Date();

  @Property({
    defaultRaw: 'NOW()',
    columnType: 'timestamptz',
    onUpdate: () => new Date(),
  })
  updatedAt: Date = new Date();
}
