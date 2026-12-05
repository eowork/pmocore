import { EntityRepository } from '@mikro-orm/postgresql';
import { QueryOrder, type FilterQuery } from '@mikro-orm/core';
import type { SystemModule } from '../../database/entities/system-module.entity';
import { PageModule } from '../../database/entities/page-module.entity';
import { UserModuleAssignment } from '../../database/entities/user-module-assignment.entity';
import type { QuerySystemModuleDto } from '../dto';

// Escapes the LIKE wildcards so a search for "50%" matches the literal text.
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export class SystemModuleRepository extends EntityRepository<SystemModule> {
  /**
   * One page of system modules plus the total match count. findAndCount runs the page query
   * and the count query with the same filters. Ties on the sort column fall back to name,
   * then id, so paging is stable.
   */
  async findAllPaginated(
    query: QuerySystemModuleDto,
  ): Promise<[SystemModule[], number]> {
    const {
      page = 1,
      limit = 20,
      sort = 'sort_order',
      order = 'asc',
      is_active,
      search,
    } = query;

    const where: FilterQuery<SystemModule> = {};
    if (is_active !== undefined) where.is_active = is_active;

    const term = search?.trim();
    if (term) {
      const pattern = `%${escapeLike(term)}%`;
      where.$or = [
        { name: { $ilike: pattern } },
        { code: { $ilike: pattern } },
      ];
    }

    const direction =
      order.toLowerCase() === 'asc' ? QueryOrder.ASC : QueryOrder.DESC;

    return this.findAndCount(where, {
      orderBy: [
        { [sort]: direction },
        { name: QueryOrder.ASC },
        { id: QueryOrder.ASC },
      ],
      limit,
      offset: (page - 1) * limit,
    });
  }

  /** The module with this code, if any. Codes are stored lowercase. */
  findByCode(code: string): Promise<SystemModule | null> {
    return this.findOne({ code: code.toLowerCase() });
  }

  /**
   * How many rows hang off the module: its pages and the user assignments to it. Both are
   * deleted with the module by the database (on delete cascade), so a module that has any
   * should be deactivated rather than deleted.
   */
  async countDependents(
    id: string,
  ): Promise<{ pages: number; assignments: number }> {
    const em = this.getEntityManager();
    const [pages, assignments] = await Promise.all([
      em.count(PageModule, { module: id }),
      em.count(UserModuleAssignment, { system_module: id }),
    ]);
    return { pages, assignments };
  }
}
