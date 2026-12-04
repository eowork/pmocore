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

  @Enum({ items: () => ModuleType })
  module!: ModuleType;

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
