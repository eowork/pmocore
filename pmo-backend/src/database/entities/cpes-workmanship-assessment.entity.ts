import {
  Entity,
  PrimaryKey,
  Property,
  ManyToOne,
  OneToMany,
  Collection,
  Unique,
} from '@mikro-orm/core';

import { CpesEvaluation } from './cpes-evaluation.entity';
import { CpesMaterialAssessment } from './cpes-material-assessment.entity';
import { CorrectiveActionRequestItem } from './cpes-corrective-action-request-item.entity';
import { User } from './user.entity';
import { WorkmanshipField } from './cpes-workmanship-fields.entity';
import { CpesWorkmanshipAssessmentRepository } from '../../cpes/repository/cpes-workmanship-assessment.repository';

@Entity({
  tableName: 'cpes_workmanship_assessments',
  repository: () => CpesWorkmanshipAssessmentRepository,
})
@Unique({ properties: ['cpes', 'workmanshipField'] })
export class CpesWorkmanshipAssessment {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @ManyToOne(() => CpesEvaluation)
  cpes!: CpesEvaluation;

  @ManyToOne(() => WorkmanshipField)
  workmanshipField!: WorkmanshipField;

  @Property({ type: 'json', columnType: 'jsonb', nullable: true })
  result?: unknown;

  // pg returns decimal as a string, so these are typed string (as in
  // construction-milestone.progress) to keep the TS type honest.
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
    () => CpesMaterialAssessment,
    (assessment) => assessment.workmanshipAssessment,
  )
  materialAssessments = new Collection<CpesMaterialAssessment>(this);

  @OneToMany(
    () => CorrectiveActionRequestItem,
    (item) => item.workmanshipAssessment,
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
