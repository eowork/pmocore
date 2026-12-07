import { EntityRepository } from '@mikro-orm/postgresql';
import { QueryOrder, type FilterQuery } from '@mikro-orm/core';
// The entity binds this repository through its @Entity() options, so everything here is a
// type import; a value import of an entity would close a runtime require cycle.
import type { RolePermission } from '../../database/entities/role-permission.entity';
import type { QueryRolePermissionDto } from '../dto/role-permission.dto';

export class RolePermissionRepository extends EntityRepository<RolePermission> {
  /**
   * One page of role-permission links plus the total match count, newest first by default.
   * roleIds and permissionIds are the live (not soft-deleted) roles and permissions that
   * match the query's filters; links to anything else are left out. Ties fall back to the
   * key so paging is stable.
   */
  findAllPaginated(
    query: QueryRolePermissionDto,
    roleIds: string[],
    permissionIds: string[],
  ): Promise<[RolePermission[], number]> {
    const { page = 1, limit = 20, order = 'desc' } = query;
    const direction =
      order.toLowerCase() === 'asc' ? QueryOrder.ASC : QueryOrder.DESC;

    const where: FilterQuery<RolePermission> = {
      roleId: { $in: roleIds },
      permissionId: { $in: permissionIds },
    };
    return this.findAndCount(where, {
      orderBy: [
        { createdAt: direction },
        { roleId: QueryOrder.ASC },
        { permissionId: QueryOrder.ASC },
      ],
      limit,
      offset: (page - 1) * limit,
    });
  }

  findLink(
    roleId: string,
    permissionId: string,
  ): Promise<RolePermission | null> {
    return this.findOne({ roleId, permissionId });
  }
}
