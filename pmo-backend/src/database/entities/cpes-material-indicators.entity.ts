import {
  Entity,
  PrimaryKey,
  Property,
  OneToMany,
  Collection,
} from '@mikro-orm/core';
import { WorkmanshipMaterialRequirement } from './cpes-workmanship-material-requirement.entity';
import { MaterialIndicatorRepository } from '../../cpes/repository/material-indicator.repository';

// Predefined CPES material indicators (01..06). Workmanship fields pick which
// ones apply through cpes_workmanship_material_requirements.
@Entity({
  tableName: 'cpes_material_indicators',
  repository: () => MaterialIndicatorRepository,
})
export class MaterialIndicator {
  @PrimaryKey()
  id!: number;

  // 01, 02, 03 ... 06
  @Property({ length: 10, unique: true })
  indicatorCode!: string;

  @Property({ type: 'text' })
  indicator!: string;

  @Property({ default: true })
  isActive: boolean = true;

  @OneToMany(
    () => WorkmanshipMaterialRequirement,
    (requirement) => requirement.materialIndicator,
  )
  workmanshipRequirements = new Collection<WorkmanshipMaterialRequirement>(
    this,
  );

  @Property({ defaultRaw: 'NOW()', columnType: 'timestamptz' })
  createdAt: Date = new Date();

  @Property({
    defaultRaw: 'NOW()',
    columnType: 'timestamptz',
    onUpdate: () => new Date(),
  })
  updatedAt: Date = new Date();
}
