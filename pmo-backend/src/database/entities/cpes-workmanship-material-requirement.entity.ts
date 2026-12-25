import {
  Entity,
  PrimaryKey,
  ManyToOne,
  Enum,
  Property,
  Unique,
} from '@mikro-orm/core';

import { ApplicabilityStatus } from '../../cpes/enums';
import { WorkmanshipField } from './cpes-workmanship-fields.entity';
import { WorkmanshipMaterialRequirementRepository } from '../../cpes/repository/workmanship-material-requirement.repository';
import { MaterialIndicator } from './cpes-material-indicators.entity';

@Entity({
  tableName: 'cpes_workmanship_material_requirements',
  repository: () => WorkmanshipMaterialRequirementRepository,
})
@Unique({
  properties: ['workmanshipField', 'materialIndicator'],
})
export class WorkmanshipMaterialRequirement {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @ManyToOne(() => WorkmanshipField)
  workmanshipField!: WorkmanshipField;

  @ManyToOne(() => MaterialIndicator)
  materialIndicator!: MaterialIndicator;

  @Enum({
    items: () => ApplicabilityStatus,
    default: ApplicabilityStatus.APPLICABLE,
  })
  defaultApplicability: ApplicabilityStatus = ApplicabilityStatus.APPLICABLE;

  @Property({ type: 'integer', default: 0 })
  sortOrder: number = 0;

  @Property({ defaultRaw: 'NOW()', columnType: 'timestamptz' })
  createdAt: Date = new Date();
}
