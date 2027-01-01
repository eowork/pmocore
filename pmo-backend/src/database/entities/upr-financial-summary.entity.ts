import {
  Check,
  Entity,
  EntityRepositoryType,
  Enum,
  ManyToOne,
  PrimaryKey,
  Property,
  Unique,
} from '@mikro-orm/core';
import { UPRReport } from './upr-report.entity';
import { UprExpenseClass, UprFund } from '../../upr-report/enums';
import { UprFinancialSummaryRepository } from '../../upr-report/repository/upr-financial-summary.repository';

/**
 * Annex D.1 of the UPR (format 2): Summary of Obligations and Disbursements.
 *
 * A fixed grid: one row per fund (RAF, IGF, BRF) and expense class (PS, MOOE, Capital
 * Outlay), so at most 9 rows per report. Only the entered amounts are stored; Budget
 * Utilization Rate (obligation / allocation), Disbursement Rate (disbursement /
 * obligation) and each fund's Grand Total are computed when the PDF is built, so they
 * can never disagree with the amounts.
 *
 * Rows are grid cells, not records, so there is no soft delete: the unique key lets a
 * save upsert each cell, and a cleared cell is simply null amounts.
 */
@Unique({
  name: 'upr_financial_summaries_report_fund_class_unique',
  properties: ['report', 'fund', 'expense_class'],
})
@Check({
  name: 'upr_financial_summaries_allocation_check',
  expression: '"allocation" >= 0',
})
@Check({
  name: 'upr_financial_summaries_obligation_check',
  expression: '"obligation" >= 0',
})
@Check({
  name: 'upr_financial_summaries_disbursement_check',
  expression: '"disbursement" >= 0',
})
@Entity({
  tableName: 'upr_financial_summaries',
  repository: () => UprFinancialSummaryRepository,
})
export class UprFinancialSummary {
  [EntityRepositoryType]?: UprFinancialSummaryRepository;

  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  // No separate index: the unique key starts with report_id and covers lookups by report.
  @ManyToOne(() => UPRReport, {
    fieldName: 'report_id',
    deleteRule: 'cascade',
    updateRule: 'cascade',
  })
  report!: UPRReport;

  @Enum({ items: () => UprFund, nativeEnumName: 'upr_fund_enum' })
  fund!: UprFund;

  @Enum({
    items: () => UprExpenseClass,
    nativeEnumName: 'upr_expense_class_enum',
  })
  expense_class!: UprExpenseClass;

  // decimal comes back from pg as a string; kept as one to avoid float rounding.
  @Property({ columnType: 'decimal(15,2)', nullable: true })
  allocation?: string;

  @Property({ columnType: 'decimal(15,2)', nullable: true })
  obligation?: string;

  @Property({ columnType: 'decimal(15,2)', nullable: true })
  disbursement?: string;

  @Property({ columnType: 'timestamptz', defaultRaw: 'now()' })
  created_at: Date = new Date();

  @Property({
    columnType: 'timestamptz',
    defaultRaw: 'now()',
    onUpdate: () => new Date(),
  })
  updated_at: Date = new Date();
}
