import { EntityRepository } from '@mikro-orm/postgresql';
import {
  QueryOrder,
  type FilterQuery,
  type QueryOrderMap,
} from '@mikro-orm/core';
// The entity binds this repository through its @Entity() options, so it is imported as a type
// only; a value import would close a runtime require cycle.
import type { Permission } from '../../database/entities/permission.entity';
import type { QueryPermissionDto } from '../dto/permission.dto';

export const PERMISSION_POPULATE = [
  'page_module',
  'page_module.module',
] as const;

// Escapes the LIKE wildcards so a search for "50%" matches the literal text.
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

/**
 * Soft-deleted permissions are hidden by the entity's notDeleted filter, except where a
 * method says otherwise.
 */
export class PermissionRepository extends EntityRepository<Permission> {
  /**
   * One page of permissions plus the total match count, each with its page and module
   * loaded. Ties on the sort column fall back to name, then id, so paging is stable.
   */
  async findAllPaginated(
    query: QueryPermissionDto,
  ): Promise<[Permission[], number]> {
    const {
      page = 1,
      limit = 20,
      sort = 'name',
      order = 'asc',
      page_module_id,
      module_id,
      unlinked,
      resource,
      is_system,
      search,
    } = query;

    const where: FilterQuery<Permission> = {};
    if (page_module_id || module_id) {
      where.page_module = {
        ...(page_module_id && { id: page_module_id }),
        ...(module_id && { module: { id: module_id } }),
      };
    } else if (unlinked !== undefined) {
      where.page_module = unlinked ? null : { $ne: null };
    }
    if (resource) where.resource = resource;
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
    const orderBy: QueryOrderMap<Permission>[] = [
      { [sort]: direction },
      { name: QueryOrder.ASC },
      { id: QueryOrder.ASC },
    ];

    return this.findAndCount(where, {
      populate: PERMISSION_POPULATE,
      orderBy,
      limit,
      offset: (page - 1) * limit,
    });
  }

  /**
   * The permission with this name, soft-deleted or not: the unique index on name covers
   * deleted rows too, so a deleted name cannot be reused.
   */
  findByNameIncludingDeleted(name: string): Promise<Permission | null> {
    return this.findOne({ name: name.toLowerCase() }, { filters: false });
  }
}
