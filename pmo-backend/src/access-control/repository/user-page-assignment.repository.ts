import { EntityRepository } from '@mikro-orm/postgresql';
import { QueryOrder, type FilterQuery } from '@mikro-orm/core';
// The entity binds this repository through its @Entity() options, so it is imported as a type
// only; a value import would close a runtime require cycle.
import type { UserPageAssignment } from '../../database/entities/user-page-assignments.entity';
import type { QueryUserPageAssignmentDto } from '../dto/user-page-assignment.dto';

// Relations every response needs: the page and its module, the module assignment (for the
// user id) and who granted it.
export const USER_PAGE_ASSIGNMENT_POPULATE = [
  'page_module',
  'page_module.module',
  'user_module_assignment',
  'assigned_by',
] as const;

export class UserPageAssignmentRepository extends EntityRepository<UserPageAssignment> {
  /**
   * One page of page grants plus the total match count, with their relations loaded. Ties
   * on the sort column fall back to id so paging is stable.
   */
  async findAllPaginated(
    query: QueryUserPageAssignmentDto,
  ): Promise<[UserPageAssignment[], number]> {
    const {
      page = 1,
      limit = 20,
      order = 'desc',
      user_id,
      user_module_assignment_id,
      page_module_id,
      module_id,
    } = query;

    const where: FilterQuery<UserPageAssignment> = {};
    if (user_module_assignment_id || user_id) {
      where.user_module_assignment = {
        ...(user_module_assignment_id && { id: user_module_assignment_id }),
        ...(user_id && { userId: user_id }),
      };
    }
    if (page_module_id || module_id) {
      where.page_module = {
        ...(page_module_id && { id: page_module_id }),
        ...(module_id && { module: module_id }),
      };
    }

    const direction =
      order.toLowerCase() === 'asc' ? QueryOrder.ASC : QueryOrder.DESC;

    return this.findAndCount(where, {
      populate: USER_PAGE_ASSIGNMENT_POPULATE,
      orderBy: [{ createdAt: direction }, { id: QueryOrder.ASC }],
      limit,
      offset: (page - 1) * limit,
    });
  }

  /** The grant of this page under this module assignment, if any. */
  findForAssignmentAndPage(
    assignmentId: string,
    pageId: string,
  ): Promise<UserPageAssignment | null> {
    return this.findOne({
      user_module_assignment: assignmentId,
      page_module: pageId,
    });
  }
}
