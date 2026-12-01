import {
  Entity,
  PrimaryKey,
  Property,
  OneToMany,
  Collection,
  Enum,
  Index,
  ManyToOne,
} from '@mikro-orm/core';

import { CpesWorkmanshipAssessment } from './cpes-workmanship-assessment.entity';
import { CorrectiveActionRequest } from './corrective-action-request.entity';
import { User } from './user.entity';
import { CpesEvaluationStatus } from '../../cpes/enums';

@Entity({ tableName: 'cpes_evaluations' })
export class CpesEvaluation {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  // construction_projects.id is a uuid. Plain column with no foreign key, like the
  // other references into the pre-existing tables of this schema.
  @Index()
  @Property({ columnType: 'uuid' })
  constructionProjectId!: string;

  @Property({ length: 255 })
  location!: string;

  @Property({ columnType: 'date' })
  dateOfVisit!: Date;

  // users.id. Column stays team_lead_id.
  @ManyToOne(() => User)
  teamLead!: User;

  @Property({ length: 255 })
  implementingOffice!: string;

  @Enum({
    items: () => CpesEvaluationStatus,
    default: CpesEvaluationStatus.DRAFT,
  })
  status: CpesEvaluationStatus = CpesEvaluationStatus.DRAFT;

  @OneToMany(() => CpesWorkmanshipAssessment, (assessment) => assessment.cpes)
  workmanshipAssessments = new Collection<CpesWorkmanshipAssessment>(this);

  @OneToMany(() => CorrectiveActionRequest, (car) => car.cpes)
  correctiveActionRequests = new Collection<CorrectiveActionRequest>(this);

  @Property({ defaultRaw: 'NOW()', columnType: 'timestamptz' })
  createdAt: Date = new Date();

  @Property({
    defaultRaw: 'NOW()',
    columnType: 'timestamptz',
    onUpdate: () => new Date(),
  })
  updatedAt: Date = new Date();
}
