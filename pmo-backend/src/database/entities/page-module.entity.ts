import {
  Entity,
  EntityRepositoryType,
  Index,
  ManyToOne,
  PrimaryKey,
  Property,
} from '@mikro-orm/core';
import { PageModuleRepository } from '../../access-control/repository/page-module.repository';
import { SystemModule } from './system-module.entity';

/**
 * A page inside a system module. Users are granted pages through user_page_assignments.
 */
@Entity({
  tableName: 'page_modules',
  repository: () => PageModuleRepository,
})
export class PageModule {
  [EntityRepositoryType]?: PageModuleRepository;

  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @Index()
  @ManyToOne(() => SystemModule, {
    fieldName: 'module_id',
    deleteRule: 'cascade',
    updateRule: 'cascade',
  })
  module!: SystemModule;

  @Property({ length: 100 })
  name!: string;

  // Stable key the code refers to the page by; unique across all modules.
  @Property({ length: 100, unique: true })
  code!: string;

  @Property({ length: 100 })
  route!: string;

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
