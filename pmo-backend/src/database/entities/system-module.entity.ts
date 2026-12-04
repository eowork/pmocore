import {
  Entity,
  EntityRepositoryType,
  PrimaryKey,
  Property,
} from '@mikro-orm/core';
import { SystemModuleRepository } from '../../access-control/repository/system-module.repository';

/**
 * A top-level module of the system (e.g. University Operations). Users are granted modules
 * through user_module_assignments; its pages live in page_modules.
 */
@Entity({
  tableName: 'system_modules',
  repository: () => SystemModuleRepository,
})
export class SystemModule {
  [EntityRepositoryType]?: SystemModuleRepository;

  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @Property({ length: 100 })
  name!: string;

  // Stable key the code refers to the module by.
  @Property({ length: 100, unique: true })
  code!: string;

  @Property({ type: 'text', columnType: 'text', nullable: true })
  description?: string | null;

  @Property({ type: 'integer', default: 0 })
  sort_order: number = 0;

  @Property({ type: 'boolean', default: true })
  is_active: boolean = true;

  @Property({ defaultRaw: 'NOW()', columnType: 'timestamptz' })
  createdAt: Date = new Date();

  @Property({
    defaultRaw: 'NOW()',
    columnType: 'timestamptz',
    onUpdate: () => new Date(),
  })
  updatedAt: Date = new Date();
}
