import { EntityRepository } from '@mikro-orm/postgresql';
import { QueryOrder } from '@mikro-orm/core';
import type { UprInitiative } from '../../database/entities/upr-initiatives.entity';

export class UprInitiativeRepository extends EntityRepository<UprInitiative> {
  /**
   * All live initiatives of a report in form order (sort_order, then id to keep ties stable),
   * with their attachments. Soft-deleted rows are skipped by the notDeleted filter.
   */
  async findByReport(reportId: string): Promise<UprInitiative[]> {
    return this.find(
      { report: reportId },
      {
        populate: ['attachment'],
        orderBy: [{ sort_order: QueryOrder.ASC }, { id: QueryOrder.ASC }],
      },
    );
  }

  /**
   * The sort_order for a new initiative appended to the end of a report's list: one past the
   * highest live one, or 1 for the first. Soft-deleted rows are skipped by the notDeleted
   * filter, so gaps they leave are not reused.
   */
  async nextSortOrder(reportId: string): Promise<number> {
    const last = await this.findOne(
      { report: reportId },
      { orderBy: { sort_order: QueryOrder.DESC }, fields: ['sort_order'] },
    );
    return (last?.sort_order ?? 0) + 1;
  }
}
