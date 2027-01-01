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
import { CorrectiveActionRequest } from './cpes-corrective-action-request.entity';
import { ConstructionProject } from './construction-project.entity';
import { User } from './user.entity';
import { CpesEvaluationStatus } from '../../cpes/enums';
import { CpesEvaluationRepository } from '../../cpes/repository/cpes-evaluation.repository';

@Entity({
  tableName: 'cpes_evaluations',
  repository: () => CpesEvaluationRepository,
})
export class CpesEvaluation {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  // construction_projects.id. Column stays construction_project_id; the foreign key
  // is added by Migration20261209010000_AddCpesConstructionProjectForeignKey.
  @Index()
  @ManyToOne(() => ConstructionProject)
  constructionProject!: ConstructionProject;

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
