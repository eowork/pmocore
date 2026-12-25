import { EntityRepository } from '@mikro-orm/postgresql';
import type { UprFinancialSummary } from '../../database/entities/upr-financial-summary.entity';
import { UprExpenseClass, UprFund } from '../enums';

const FUND_ORDER = Object.values(UprFund);
const CLASS_ORDER = Object.values(UprExpenseClass);

export class UprFinancialSummaryRepository extends EntityRepository<UprFinancialSummary> {
  /**
   * The D.1 rows of a report in the order the form prints them: RAF, IGF, BRF, each as
   * PS, MOOE, Capital Outlay. Sorted here because enum columns sort by declaration order
   * in Postgres only, and that order is an implementation detail of the migration.
   */
  async findByReport(reportId: string): Promise<UprFinancialSummary[]> {
    const rows = await this.find({ report: reportId });
    return rows.sort(
      (a, b) =>
        FUND_ORDER.indexOf(a.fund) - FUND_ORDER.indexOf(b.fund) ||
        CLASS_ORDER.indexOf(a.expense_class) -
          CLASS_ORDER.indexOf(b.expense_class),
    );
  }
}
