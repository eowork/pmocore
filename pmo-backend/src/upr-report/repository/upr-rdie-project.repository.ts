import { EntityRepository } from '@mikro-orm/postgresql';
import { QueryOrder } from '@mikro-orm/core';
import type { UprRdieProject } from '../../database/entities/upr-rdie-project.entity';
import type { RdieCategory, UprFundingType } from '../enums';

export class UprRdieProjectRepository extends EntityRepository<UprRdieProject> {
  /**
   * All live Annex A projects of a report in the order the PDF prints them: category,
   * fiscal year, funding type, then sort_order (id keeps ties stable).
   */
  async findByReport(reportId: string): Promise<UprRdieProject[]> {
    return this.find(
      { report: reportId },
      {
        orderBy: [
          { category: QueryOrder.ASC },
          { fiscal_year: QueryOrder.ASC },
          { funding_type: QueryOrder.ASC },
          { sort_order: QueryOrder.ASC },
          { id: QueryOrder.ASC },
        ],
      },
    );
  }

  /**
   * sort_order for a project appended to the end of its table (same report, category,
   * fiscal year and funding type): one past the highest live one, or 1 for the first.
   */
  async nextSortOrder(
    reportId: string,
    category: RdieCategory,
    fiscalYear: number,
    fundingType: UprFundingType,
  ): Promise<number> {
    const last = await this.findOne(
      {
        report: reportId,
        category,
        fiscal_year: fiscalYear,
        funding_type: fundingType,
      },
      { orderBy: { sort_order: QueryOrder.DESC }, fields: ['sort_order'] },
    );
    return (last?.sort_order ?? 0) + 1;
  }
}
