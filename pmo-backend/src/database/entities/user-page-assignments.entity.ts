import {
  Entity,
  EntityRepositoryType,
  Index,
  ManyToOne,
  PrimaryKey,
  Property,
  Unique,
} from '@mikro-orm/core';
import { PageModule } from './page-module.entity';
import { UserModuleAssignment } from './user-module-assignment.entity';
import { User } from './user.entity';
import { UserPageAssignmentRepository } from '../../access-control/repository/user-page-assignment.repository';

/**
 * Grants one page of a module to a user, under the user's assignment to that module.
 *
 * The database does not check that page_module.module is the same module as
 * user_module_assignment.system_module; the service that creates these rows must.
 */
@Entity({
  tableName: 'user_page_assignments',
  repository: () => UserPageAssignmentRepository,
})
@Unique({
  name: 'user_page_assignments_assignment_page_unique',
  properties: ['user_module_assignment', 'page_module'],
})
export class UserPageAssignment {
  [EntityRepositoryType]?: UserPageAssignmentRepository;

  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @ManyToOne(() => UserModuleAssignment, {
    fieldName: 'user_module_assignment_id',
    deleteRule: 'cascade',
    updateRule: 'cascade',
  })
  user_module_assignment!: UserModuleAssignment;

  @Index()
  @ManyToOne(() => PageModule, {
    fieldName: 'page_module_id',
    deleteRule: 'cascade',
    updateRule: 'cascade',
  })
  page_module!: PageModule;

  // Who granted the page. Kept as null if that user is deleted, so the grant survives.
  @Index()
  @ManyToOne(() => User, {
    fieldName: 'assigned_by',
    nullable: true,
    deleteRule: 'set null',
    updateRule: 'cascade',
  })
  assigned_by?: User;

  @Property({ defaultRaw: 'NOW()', columnType: 'timestamptz' })
  createdAt: Date = new Date();
}
