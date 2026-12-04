import {
  Entity,
  Enum,
  Index,
  ManyToOne,
  PrimaryKey,
  Property,
} from '@mikro-orm/core';
import { ModuleType } from '../../common/enums';
import { UserModuleAssignmentRepository } from '../../common/repository/user-module-assignment.repository';
import { SystemModule } from './system-module.entity';

@Entity({
  tableName: 'user_module_assignments',
  repository: () => UserModuleAssignmentRepository,
})
export class UserModuleAssignment {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @Property({ columnType: 'uuid' })
  userId!: string;

  // Legacy. Replaced by system_module; kept in step for CONSTRUCTION, REPAIR and OPERATIONS
  // while the old access checks still read it, null for every other module. See
  // common/utils/legacy-module-type.ts.
  @Enum({ items: () => ModuleType, nullable: true })
  module?: ModuleType | null;

  // The module the user is assigned to. Nullable only for rows created before system_modules
  // existed whose legacy module has no system module (ALL); new rows always set it.
  @Index()
  @ManyToOne(() => SystemModule, {
    fieldName: 'module_id',
    nullable: true,
    deleteRule: 'cascade',
    updateRule: 'cascade',
  })
  system_module?: SystemModule;

  @Property({ nullable: true, columnType: 'uuid' })
  assignedBy?: string;

  @Property({ defaultRaw: 'NOW()', columnType: 'timestamptz' })
  assignedAt: Date = new Date();

  @Property({ defaultRaw: 'NOW()', columnType: 'timestamptz' })
  createdAt: Date = new Date();
}
