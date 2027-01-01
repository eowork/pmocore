import { EntityRepository } from '@mikro-orm/postgresql';
import { QueryOrder } from '@mikro-orm/core';
import type { UprPhysicalProject } from '../../database/entities/upr-physical-project.entity';
import type { UprFundingType, UprPhysicalAnnex } from '../enums';

export class UprPhysicalProjectRepository extends EntityRepository<UprPhysicalProject> {
  /**
   * All live Annex B/C projects of a report in the order the PDF prints them: annex,
   * fiscal year, funding type (null for Annex C), then sort_order (id keeps ties stable).
   * Pass an annex to get only that annex's rows.
   */
  async findByReport(
    reportId: string,
    annex?: UprPhysicalAnnex,
  ): Promise<UprPhysicalProject[]> {
    return this.find(
      { report: reportId, ...(annex ? { annex } : {}) },
      {
        orderBy: [
          { annex: QueryOrder.ASC },
          { fiscal_year: QueryOrder.ASC },
          { funding_type: QueryOrder.ASC_NULLS_FIRST },
          { sort_order: QueryOrder.ASC },
          { id: QueryOrder.ASC },
        ],
      },
    );
  }

  /**
   * sort_order for a project appended to the end of its table (same report, annex, fiscal
   * year and funding type): one past the highest live one, or 1 for the first.
   */
  async nextSortOrder(
    reportId: string,
    annex: UprPhysicalAnnex,
    fiscalYear: number,
    fundingType: UprFundingType | null,
  ): Promise<number> {
    const last = await this.findOne(
      {
        report: reportId,
        annex,
        fiscal_year: fiscalYear,
        funding_type: fundingType,
      },
      { orderBy: { sort_order: QueryOrder.DESC }, fields: ['sort_order'] },
    );
    return (last?.sort_order ?? 0) + 1;
  }
}
