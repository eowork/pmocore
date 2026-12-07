import {
  Entity,
  EntityRepositoryType,
  Filter,
  Index,
  ManyToOne,
  PrimaryKey,
  Property,
} from '@mikro-orm/core';
import { PermissionRepository } from '../../access-control/repository/permission.repository';
import { PageModule } from './page-module.entity';

@Filter({ name: 'notDeleted', cond: { deletedAt: null }, default: true })
@Entity({ tableName: 'permissions', repository: () => PermissionRepository })
export class Permission {
  [EntityRepositoryType]?: PermissionRepository;

  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @Property({ length: 100, unique: true })
  name!: string;

  @Property({ nullable: true, length: 255 })
  displayName?: string | null;

  @Property({ nullable: true, columnType: 'text' })
  description?: string | null;

  @Property({ nullable: true, length: 100 })
  module?: string | null;

  // Page this permission belongs to. Set to null if the page is deleted: permissions are
  // soft-deleted, so a database cascade would bypass deletedAt and role_permissions.
  @Index()
  @ManyToOne(() => PageModule, {
    fieldName: 'page_module_id',
    nullable: true,
    deleteRule: 'set null',
    updateRule: 'cascade',
  })
  page_module?: PageModule | null;

  @Property({ length: 100 })
  resource!: string;

  @Property({ length: 100 })
  action!: string;

  @Property({ type: 'boolean', default: false })
  isSystem: boolean = false;

  @Property({ nullable: true, columnType: 'uuid' })
  createdBy?: string;

  @Property({ nullable: true, columnType: 'jsonb' })
  metadata?: Record<string, any>;

  @Property({ nullable: true, columnType: 'uuid' })
  deletedBy?: string;

  @Property({ defaultRaw: 'NOW()', columnType: 'timestamptz' })
  createdAt: Date = new Date();

  @Property({
    defaultRaw: 'NOW()',
    onUpdate: () => new Date(),
    columnType: 'timestamptz',
  })
  updatedAt: Date = new Date();

  @Property({ nullable: true, columnType: 'timestamptz' })
  deletedAt?: Date;
}
