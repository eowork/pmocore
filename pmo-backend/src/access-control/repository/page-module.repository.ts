import { EntityRepository } from '@mikro-orm/postgresql';
import {
  QueryOrder,
  type FilterQuery,
  type QueryOrderMap,
} from '@mikro-orm/core';
import type { PageModule } from '../../database/entities/page-module.entity';
import { Permission } from '../../database/entities/permission.entity';
import { UserPageAssignment } from '../../database/entities/user-page-assignments.entity';
import type { QueryPageModuleDto } from '../dto';

// Escapes the LIKE wildcards so a search for "50%" matches the literal text.
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export class PageModuleRepository extends EntityRepository<PageModule> {
  /**
   * One page of page modules plus the total match count, each with its module loaded.
   * Sorting by sort_order groups the pages by module, in module order. Ties fall back to
   * name, then id, so paging is stable.
   */
  async findAllPaginated(
    query: QueryPageModuleDto,
  ): Promise<[PageModule[], number]> {
    const {
      page = 1,
      limit = 20,
      sort = 'sort_order',
      order = 'asc',
      module_id,
      module_code,
      is_active,
      search,
    } = query;

    const where: FilterQuery<PageModule> = {};
    if (module_id || module_code) {
      where.module = {
        ...(module_id && { id: module_id }),
        ...(module_code && { code: module_code }),
      };
    }
    if (is_active !== undefined) where.is_active = is_active;

    const term = search?.trim();
    if (term) {
      const pattern = `%${escapeLike(term)}%`;
      where.$or = [
        { name: { $ilike: pattern } },
        { code: { $ilike: pattern } },
        { route: { $ilike: pattern } },
      ];
    }

    const direction =
      order.toLowerCase() === 'asc' ? QueryOrder.ASC : QueryOrder.DESC;
    const orderBy: QueryOrderMap<PageModule>[] = [];
    if (sort === 'sort_order') {
      orderBy.push({ module: { sort_order: direction } });
      orderBy.push({ module: { name: direction } });
    }
    orderBy.push(
      { [sort]: direction },
      { name: QueryOrder.ASC },
      { id: QueryOrder.ASC },
    );

    return this.findAndCount(where, {
      populate: ['module'],
      orderBy,
      limit,
      offset: (page - 1) * limit,
    });
  }

  /** The page with this code, if any. Codes are stored lowercase. */
  findByCode(code: string): Promise<PageModule | null> {
    return this.findOne({ code: code.toLowerCase() });
  }

  /**
   * How many rows point at the page: user grants (deleted with the page, on delete cascade)
   * and permissions that are not soft-deleted (unlinked, on delete set null).
   */
  async countDependents(
    id: string,
  ): Promise<{ assignments: number; permissions: number }> {
    const em = this.getEntityManager();
    const [assignments, permissions] = await Promise.all([
      em.count(UserPageAssignment, { page_module: id }),
      em.count(Permission, { page_module: id }),
    ]);
    return { assignments, permissions };
  }
}
