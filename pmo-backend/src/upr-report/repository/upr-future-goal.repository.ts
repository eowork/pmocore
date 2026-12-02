import { EntityRepository } from '@mikro-orm/postgresql';
import { QueryOrder } from '@mikro-orm/core';
import type { UprFutureGoal } from '../../database/entities/upr-future-goal.entity';

export class UprFutureGoalRepository extends EntityRepository<UprFutureGoal> {
  /**
   * All live future goals of a report in form order (sort_order, then id to keep ties
   * stable). Soft-deleted rows are skipped by the notDeleted filter.
   */
  async findByReport(reportId: string): Promise<UprFutureGoal[]> {
    return this.find(
      { report: reportId },
      { orderBy: [{ sort_order: QueryOrder.ASC }, { id: QueryOrder.ASC }] },
    );
  }

  /** One past the highest live sort_order of the report, or 1 for the first. */
  async nextSortOrder(reportId: string): Promise<number> {
    const last = await this.findOne(
      { report: reportId },
      { orderBy: { sort_order: QueryOrder.DESC }, fields: ['sort_order'] },
    );
    return (last?.sort_order ?? 0) + 1;
  }
}
