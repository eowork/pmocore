import {
  Entity,
  EntityRepositoryType,
  PrimaryKey,
  PrimaryKeyProp,
  Property,
} from '@mikro-orm/core';
import { RolePermissionRepository } from '../../access-control/repository/role-permission.repository';

@Entity({
  tableName: 'role_permissions',
  repository: () => RolePermissionRepository,
})
export class RolePermission {
  [PrimaryKeyProp]?: ['roleId', 'permissionId'];

  [EntityRepositoryType]?: RolePermissionRepository;

  @PrimaryKey({ columnType: 'uuid' })
  roleId!: string;

  @PrimaryKey({ columnType: 'uuid' })
  permissionId!: string;

  @Property({ defaultRaw: 'NOW()', columnType: 'timestamptz' })
  createdAt: Date = new Date();

  @Property({ nullable: true, columnType: 'uuid' })
  createdBy?: string;
}
