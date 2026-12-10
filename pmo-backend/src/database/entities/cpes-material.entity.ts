import {
  Entity,
  PrimaryKey,
  Property,
  OneToMany,
  Collection,
} from '@mikro-orm/core';

import { WorkmanshipMaterialRequirement } from './cpes-workmanship-material-requirement.entity';
import { CpesMaterialAssessment } from './cpes-material-assessment.entity';

@Entity({ tableName: 'cpes_materials' })
export class Material {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @Property({ length: 100, unique: true })
  materialCode!: string;

  @Property({ length: 50 })
  itemCode!: string;

  @Property({ type: 'integer' })
  indicator!: number;

  @Property({ length: 255 })
  materialTitle!: string;

  @Property({ type: 'text', nullable: true })
  description?: string;

  @OneToMany(
    () => WorkmanshipMaterialRequirement,
    (requirement) => requirement.material,
  )
  workmanshipRequirements = new Collection<WorkmanshipMaterialRequirement>(
    this,
  );

  @OneToMany(() => CpesMaterialAssessment, (assessment) => assessment.material)
  assessments = new Collection<CpesMaterialAssessment>(this);

  @Property({ defaultRaw: 'NOW()', columnType: 'timestamptz' })
  createdAt: Date = new Date();

  @Property({
    defaultRaw: 'NOW()',
    columnType: 'timestamptz',
    onUpdate: () => new Date(),
  })
  updatedAt: Date = new Date();
}
