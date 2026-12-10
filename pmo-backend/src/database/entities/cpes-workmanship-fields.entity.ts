import {
  Entity,
  PrimaryKey,
  Property,
  OneToMany,
  Collection,
} from '@mikro-orm/core';

import { CpesWorkmanshipAssessment } from './cpes-workmanship-assessment.entity';
import { WorkmanshipMaterialRequirement } from './cpes-workmanship-material-requirement.entity';
import { WorkmanshipFieldRepository } from '../../cpes/repository/workmanship-field.repository';

@Entity({
  tableName: 'cpes_workmanship_fields',
  repository: () => WorkmanshipFieldRepository,
})
export class WorkmanshipField {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @Property({ length: 255 })
  itemTitle!: string;

  @Property({ length: 50 })
  itemCode!: string;

  @Property({ length: 50, nullable: true })
  subItemCode?: string;

  @Property({ length: 100 })
  resultType!: string;

  @Property({ length: 100 })
  workmanshipType!: string;

  @Property({ length: 100, nullable: true })
  indicator?: string;

  @OneToMany(
    () => CpesWorkmanshipAssessment,
    (assessment) => assessment.workmanshipField,
  )
  assessments = new Collection<CpesWorkmanshipAssessment>(this);

  @OneToMany(
    () => WorkmanshipMaterialRequirement,
    (requirement) => requirement.workmanshipField,
  )
  materialRequirements = new Collection<WorkmanshipMaterialRequirement>(this);

  @Property({ defaultRaw: 'NOW()', columnType: 'timestamptz' })
  createdAt: Date = new Date();

  @Property({
    defaultRaw: 'NOW()',
    columnType: 'timestamptz',
    onUpdate: () => new Date(),
  })
  updatedAt: Date = new Date();
}
