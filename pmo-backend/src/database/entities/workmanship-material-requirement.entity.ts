import {
  Entity,
  PrimaryKey,
  ManyToOne,
  Enum,
  Property,
  Unique,
} from '@mikro-orm/core';

import { Material } from './material.entity';
import { ApplicabilityStatus } from '../../cpes/enums';
import { WorkmanshipField } from './workmanship-fields.entity';
import { WorkmanshipMaterialRequirementRepository } from '../../cpes/repository/workmanship-material-requirement.repository';

@Entity({
  tableName: 'workmanship_material_requirements',
  repository: () => WorkmanshipMaterialRequirementRepository,
})
@Unique({
  properties: ['workmanshipField', 'material'],
})
export class WorkmanshipMaterialRequirement {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @ManyToOne(() => WorkmanshipField)
  workmanshipField!: WorkmanshipField;

  @ManyToOne(() => Material)
  material!: Material;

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
