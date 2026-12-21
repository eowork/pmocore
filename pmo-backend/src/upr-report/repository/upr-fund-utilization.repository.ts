import { EntityRepository } from '@mikro-orm/postgresql';
import { QueryOrder } from '@mikro-orm/core';
import type { UprFundUtilization } from '../../database/entities/upr-fund-utilization.entity';
import { UprFundUtilizationSection } from '../enums';

const SECTION_ORDER = Object.values(UprFundUtilizationSection);

export class UprFundUtilizationRepository extends EntityRepository<UprFundUtilization> {
  /**
   * Live rows of a report in form order: D.2 programs, D.2 LFPs, D.3, D.4, D.6, each by
   * sort_order (id keeps ties stable). Pass a section to get only that table.
   */
  async findByReport(
    reportId: string,
    section?: UprFundUtilizationSection,
  ): Promise<UprFundUtilization[]> {
    const rows = await this.find(
      { report: reportId, ...(section ? { section } : {}) },
      { orderBy: [{ sort_order: QueryOrder.ASC }, { id: QueryOrder.ASC }] },
    );
    // Stable sort, so sort_order/id order is kept within each section.
    return rows.sort(
      (a, b) =>
        SECTION_ORDER.indexOf(a.section) - SECTION_ORDER.indexOf(b.section),
    );
  }

  /**
   * sort_order for a row appended to the end of a section: one past the highest live
   * one, or 1 for the first.
   */
  async nextSortOrder(
    reportId: string,
    section: UprFundUtilizationSection,
  ): Promise<number> {
    const last = await this.findOne(
      { report: reportId, section },
      { orderBy: { sort_order: QueryOrder.DESC }, fields: ['sort_order'] },
    );
    return (last?.sort_order ?? 0) + 1;
  }
}
