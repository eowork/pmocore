import {
  Entity,
  PrimaryKey,
  Property,
  OneToMany,
  Collection,
  Enum,
  Unique,
} from '@mikro-orm/core';

import { CpesWorkmanshipAssessment } from './cpes-workmanship-assessment.entity';
import { WorkmanshipMaterialRequirement } from './cpes-workmanship-material-requirement.entity';
import { WorkmanshipCategory, WorkmanshipType } from '../../cpes/enums';
import { WorkmanshipFieldRepository } from '../../cpes/repository/workmanship-field.repository';

@Entity({
  tableName: 'cpes_workmanship_fields',
  repository: () => WorkmanshipFieldRepository,
})
// Unique per workmanship type, so HBWS, IRWS, SDWS and RBWS can reuse the same codes. A
// sub-item code can repeat within an item when its category differs (MAJOR, MINOR, NONE).
// Rows with no sub-item code never conflict: Postgres treats nulls as distinct.
@Unique({
  properties: ['workmanshipType', 'itemCode', 'subItemCode', 'category'],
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

  @Enum({ items: () => WorkmanshipType })
  workmanshipType!: WorkmanshipType;

  // Major or minor item of work; NONE when it is neither.
  @Enum({
    items: () => WorkmanshipCategory,
    default: WorkmanshipCategory.NONE,
  })
  category: WorkmanshipCategory = WorkmanshipCategory.NONE;

  @Property({ type: 'text', nullable: true })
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
