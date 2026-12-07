import { EntityRepository } from '@mikro-orm/postgresql';
import { QueryOrder, type FilterQuery } from '@mikro-orm/core';
import { ModuleType } from '../enums';
import { UserPageAssignment } from '../../database/entities/user-page-assignments.entity';
import type { QueryUserModuleAssignmentDto } from '../../access-control/dto/user-module-assignment.dto';
// The entity binds this repository back through its @Entity() options, so importing it as a
// value here would close a runtime require cycle. As a type it is erased at compile time.
import type { UserModuleAssignment } from '../../database/entities/user-module-assignment.entity';

export class UserModuleAssignmentRepository extends EntityRepository<UserModuleAssignment> {
  /**
   * Whether a user may enter a module. ModuleType.ALL is a wildcard grant that satisfies every
   * module, so it is always accepted alongside the module asked for.
   */
  async hasModuleAccess(userId: string, module: ModuleType): Promise<boolean> {
    const count = await this.count({
      userId,
      module: { $in: [module, ModuleType.ALL] },
    });
    return count > 0;
  }

  /**
   * Every legacy module a user holds a grant for, wildcard grants included. Assignments to
   * system modules with no legacy ModuleType (module is null) are left out.
   */
  async findModulesForUser(userId: string): Promise<ModuleType[]> {
    const rows = await this.find(
      { userId, module: { $ne: null } },
      { fields: ['module'] },
    );
    return rows.flatMap((r) => (r.module ? [r.module] : []));
  }

  /**
   * One page of assignments plus the total match count, each with its system module
   * loaded. Ties on the sort column fall back to id so paging is stable.
   */
  async findAllPaginated(
    query: QueryUserModuleAssignmentDto,
  ): Promise<[UserModuleAssignment[], number]> {
    const {
      page = 1,
      limit = 20,
      sort = 'assignedAt',
      order = 'desc',
      user_id,
      module_id,
      module_code,
    } = query;

    const where: FilterQuery<UserModuleAssignment> = {};
    if (user_id) where.userId = user_id;
    if (module_id || module_code) {
      where.system_module = {
        ...(module_id && { id: module_id }),
        ...(module_code && { code: module_code }),
      };
    }

    const direction =
      order.toLowerCase() === 'asc' ? QueryOrder.ASC : QueryOrder.DESC;

    return this.findAndCount(where, {
      populate: ['system_module'],
      orderBy: [{ [sort]: direction }, { id: QueryOrder.ASC }],
      limit,
      offset: (page - 1) * limit,
    });
  }

  /** The user's assignment to this system module, if any. */
  findForUserAndModule(
    userId: string,
    moduleId: string,
  ): Promise<UserModuleAssignment | null> {
    return this.findOne({ userId, system_module: moduleId });
  }

  /** How many page grants hang off the assignment (deleted with it, on delete cascade). */
  countPageGrants(id: string): Promise<number> {
    return this.getEntityManager().count(UserPageAssignment, {
      user_module_assignment: id,
    });
  }
}
