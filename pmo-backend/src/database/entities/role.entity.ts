import {
  Entity,
  EntityRepositoryType,
  Filter,
  PrimaryKey,
  Property,
} from '@mikro-orm/core';
import { RoleRepository } from '../../access-control/repository/role.repository';

@Filter({ name: 'notDeleted', cond: { deletedAt: null }, default: true })
@Entity({ tableName: 'roles', repository: () => RoleRepository })
export class Role {
  [EntityRepositoryType]?: RoleRepository;

  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @Property({ length: 100, unique: true })
  name!: string;

  @Property({ nullable: true, length: 255 })
  displayName?: string | null;

  @Property({ nullable: true, columnType: 'text' })
  description?: string | null;

  @Property({ nullable: true, type: 'integer' })
  rank?: number | null;

  @Property({ type: 'boolean', default: false })
  isSystem: boolean = false;

  @Property({ nullable: true, columnType: 'uuid' })
  createdBy?: string;

  @Property({ nullable: true, columnType: 'uuid' })
  updatedBy?: string;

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
