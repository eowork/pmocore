import { EntityRepository } from '@mikro-orm/postgresql';
import {
  QueryOrder,
  type FilterQuery,
  type QueryOrderMap,
} from '@mikro-orm/core';
// The entity binds this repository through its @Entity() options, so entities are imported as
// types only where possible; Role itself must stay a type import to avoid a require cycle.
import type { Role } from '../../database/entities/role.entity';
import { Permission } from '../../database/entities/permission.entity';
import { RolePermission } from '../../database/entities/role-permission.entity';
import type { QueryRoleDto } from '../dto/role.dto';

// Escapes the LIKE wildcards so a search for "50%" matches the literal text.
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

/**
 * Soft-deleted roles are hidden by the entity's notDeleted filter, except where a method
 * says otherwise.
 */
export class RoleRepository extends EntityRepository<Role> {
  /** One page of roles plus the total match count. Ties fall back to name, then id. */
  async findAllPaginated(query: QueryRoleDto): Promise<[Role[], number]> {
    const {
      page = 1,
      limit = 20,
      sort = 'name',
      order = 'asc',
      is_system,
      search,
    } = query;

    const where: FilterQuery<Role> = {};
    if (is_system !== undefined) where.isSystem = is_system;

    const term = search?.trim();
    if (term) {
      const pattern = `%${escapeLike(term)}%`;
      where.$or = [
        { name: { $ilike: pattern } },
        { displayName: { $ilike: pattern } },
        { description: { $ilike: pattern } },
      ];
    }

    const direction =
      order.toLowerCase() === 'asc' ? QueryOrder.ASC : QueryOrder.DESC;
    const orderBy: QueryOrderMap<Role>[] = [
      { [sort]: direction },
      { name: QueryOrder.ASC },
      { id: QueryOrder.ASC },
    ];

    return this.findAndCount(where, {
      orderBy,
      limit,
      offset: (page - 1) * limit,
    });
  }

  /**
   * A role whose name equals this one ignoring case, soft-deleted or not: the unique index
   * on name covers deleted rows, and "admin" next to "Admin" would only confuse.
   */
  findByNameIncludingDeleted(name: string): Promise<Role | null> {
    return this.findOne(
      { name: { $ilike: escapeLike(name) } },
      { filters: false },
    );
  }

  /**
   * The live permissions of each role, sorted by name, with their pages loaded. Rows in
   * role_permissions that point at a soft-deleted permission are skipped.
   */
  async findPermissionsByRole(
    roleIds: string[],
  ): Promise<Map<string, Permission[]>> {
    const result = new Map<string, Permission[]>(roleIds.map((id) => [id, []]));
    if (roleIds.length === 0) return result;

    const em = this.getEntityManager();
    const links = await em.find(RolePermission, { roleId: { $in: roleIds } });
    const permissionIds = [...new Set(links.map((l) => l.permissionId))];
    if (permissionIds.length === 0) return result;

    const permissions = await em.find(
      Permission,
      { id: { $in: permissionIds } },
      { populate: ['page_module'], orderBy: { name: QueryOrder.ASC } },
    );
    const byId = new Map(permissions.map((p) => [p.id, p]));
    for (const link of links) {
      const permission = byId.get(link.permissionId);
      if (permission) result.get(link.roleId)?.push(permission);
    }
    for (const list of result.values()) {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }
    return result;
  }

  /** How many users hold each role. Roles with none map to 0. */
  async countUsersByRole(roleIds: string[]): Promise<Map<string, number>> {
    const result = new Map<string, number>(roleIds.map((id) => [id, 0]));
    if (roleIds.length === 0) return result;

    const rows = await this.getEntityManager()
      .getConnection()
      .execute<
        { role_id: string; count: number }[]
      >('select role_id, count(*)::int as count from user_roles where role_id in (?) group by role_id', [roleIds]);
    for (const row of rows) result.set(row.role_id, row.count);
    return result;
  }
}
