import { EntityRepository } from '@mikro-orm/postgresql';
import { QueryOrder } from '@mikro-orm/core';
import type { UprCatchUpPlan } from '../../database/entities/upr-catch-up-plan.entity';
import { UprAppropriationType } from '../enums';

const TYPE_ORDER = Object.values(UprAppropriationType);

export class UprCatchUpPlanRepository extends EntityRepository<UprCatchUpPlan> {
  /**
   * Live D.5 rows of a report in form order: Current, then Continuing Appropriations,
   * each by sort_order (id keeps ties stable).
   */
  async findByReport(reportId: string): Promise<UprCatchUpPlan[]> {
    const rows = await this.find(
      { report: reportId },
      { orderBy: [{ sort_order: QueryOrder.ASC }, { id: QueryOrder.ASC }] },
    );
    // Stable sort, so sort_order/id order is kept within each group.
    return rows.sort(
      (a, b) =>
        TYPE_ORDER.indexOf(a.appropriation_type) -
        TYPE_ORDER.indexOf(b.appropriation_type),
    );
  }

  /**
   * sort_order for a row appended to the end of a group: one past the highest live one,
   * or 1 for the first.
   */
  async nextSortOrder(
    reportId: string,
    appropriationType: UprAppropriationType,
  ): Promise<number> {
    const last = await this.findOne(
      { report: reportId, appropriation_type: appropriationType },
      { orderBy: { sort_order: QueryOrder.DESC }, fields: ['sort_order'] },
    );
    return (last?.sort_order ?? 0) + 1;
  }
}
