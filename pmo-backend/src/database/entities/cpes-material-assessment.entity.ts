import {
  Entity,
  PrimaryKey,
  Property,
  ManyToOne,
  Enum,
  OneToMany,
  Collection,
  Unique,
} from '@mikro-orm/core';

import { CpesWorkmanshipAssessment } from './cpes-workmanship-assessment.entity';
import { User } from './user.entity';
import { ApplicabilityStatus } from '../../cpes/enums';
import { CorrectiveActionRequestItem } from './cpes-corrective-action-request-item.entity';
import { CpesMaterialAssessmentRepository } from '../../cpes/repository/cpes-material-assessment.repository';
import { WorkmanshipMaterialRequirement } from './cpes-workmanship-material-requirement.entity';

@Entity({
  tableName: 'cpes_material_assessments',
  repository: () => CpesMaterialAssessmentRepository,
})
@Unique({ properties: ['workmanshipAssessment', 'materialRequirement'] })
export class CpesMaterialAssessment {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @ManyToOne(() => CpesWorkmanshipAssessment)
  workmanshipAssessment!: CpesWorkmanshipAssessment;

  @ManyToOne(() => WorkmanshipMaterialRequirement)
  materialRequirement!: WorkmanshipMaterialRequirement;

  @Enum({
    items: () => ApplicabilityStatus,
    default: ApplicabilityStatus.APPLICABLE,
  })
  applicabilityStatus: ApplicabilityStatus = ApplicabilityStatus.APPLICABLE;

  @Property({ type: 'json', columnType: 'jsonb', nullable: true })
  result?: unknown;

  // pg returns decimal as a string; see cpes-workmanship-assessment.
  @Property({ columnType: 'decimal(10,2)', nullable: true })
  factor?: string;

  @Property({ columnType: 'decimal(10,2)', nullable: true })
  score?: string;

  // users.id. Column stays evaluator_id.
  @ManyToOne(() => User)
  evaluator!: User;

  @Property({ type: 'text', nullable: true })
  remarks?: string;

  @OneToMany(
    () => CorrectiveActionRequestItem,
    (item) => item.materialAssessment,
  )
  correctiveActionItems = new Collection<CorrectiveActionRequestItem>(this);

  @Property({ defaultRaw: 'NOW()', columnType: 'timestamptz' })
  createdAt: Date = new Date();

  @Property({
    defaultRaw: 'NOW()',
    columnType: 'timestamptz',
    onUpdate: () => new Date(),
  })
  updatedAt: Date = new Date();
}
