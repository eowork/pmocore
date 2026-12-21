import {
  Check,
  Entity,
  EntityRepositoryType,
  Enum,
  Filter,
  Index,
  ManyToOne,
  PrimaryKey,
  Property,
} from '@mikro-orm/core';
import { UPRReport } from './upr-report.entity';
import { UprFundUtilizationSection } from '../../upr-report/enums';
import { UprFundUtilizationRepository } from '../../upr-report/repository/upr-fund-utilization.repository';

/**
 * Annex D.2, D.3, D.4 and D.6 of the UPR (format 2). All five tables carry the same
 * figures, so they share one table and `section` says which one a row is printed in:
 *  - RAF_PROGRAM: D.2 Regular Agency Funds, Programs ("Operations/Programs").
 *  - LFP: D.2 Locally Funded Projects ("Name of LFPs").
 *  - IGF_PROGRAM: D.3 Internally Generated Funds ("Program").
 *  - BRF: D.4 Business Related Funds. One unnamed row per report; its allotment is the
 *    form's "Approved Budget".
 *  - EFP: D.6 Externally Funded Projects ("Name of Project").
 *
 * Only the entered amounts are stored. % Utilization per Target (obligation / target),
 * % Utilization per Approved Budget (obligation / allotment), Disbursement Rate
 * (disbursement / obligation) and the TOTAL row are computed when the PDF is built.
 */
@Check({
  name: 'upr_fund_utilizations_name_check',
  expression: '"section" = \'BRF\' or "name" is not null',
})
@Check({
  name: 'upr_fund_utilizations_allotment_check',
  expression: '"allotment" >= 0',
})
@Check({
  name: 'upr_fund_utilizations_target_check',
  expression: '"target" >= 0',
})
@Check({
  name: 'upr_fund_utilizations_obligation_check',
  expression: '"obligation" >= 0',
})
@Check({
  name: 'upr_fund_utilizations_disbursement_check',
  expression: '"disbursement" >= 0',
})
// D.4 has a single row per report. Partial so a soft-deleted row does not block a new one.
@Index({
  name: 'uq_upr_fund_utilizations_brf',
  expression:
    'create unique index "uq_upr_fund_utilizations_brf" on "upr_fund_utilizations" ("report_id") where "section" = \'BRF\' and "deleted_at" is null',
})
@Index({
  name: 'upr_fund_utilizations_report_order_index',
  properties: ['report', 'section', 'sort_order'],
})
@Filter({ name: 'notDeleted', cond: { deletedAt: null }, default: true })
@Entity({
  tableName: 'upr_fund_utilizations',
  repository: () => UprFundUtilizationRepository,
})
export class UprFundUtilization {
  [EntityRepositoryType]?: UprFundUtilizationRepository;

  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @ManyToOne(() => UPRReport, {
    fieldName: 'report_id',
    deleteRule: 'cascade',
    updateRule: 'cascade',
  })
  report!: UPRReport;

  @Enum({
    items: () => UprFundUtilizationSection,
    nativeEnumName: 'upr_fund_utilization_section_enum',
  })
  section!: UprFundUtilizationSection;

  // The program, LFP or project name. Required except for the single BRF row.
  @Property({ type: 'text', nullable: true })
  name?: string;

  // decimal comes back from pg as a string; kept as one to avoid float rounding.
  // For BRF this is the "Approved Budget".
  @Property({ columnType: 'decimal(15,2)', nullable: true })
  allotment?: string;

  @Property({ columnType: 'decimal(15,2)', nullable: true })
  target?: string;

  @Property({ columnType: 'decimal(15,2)', nullable: true })
  obligation?: string;

  @Property({ columnType: 'decimal(15,2)', nullable: true })
  disbursement?: string;

  @Property({ type: 'integer' })
  sort_order!: number;

  @Property({ columnType: 'timestamptz', defaultRaw: 'now()' })
  created_at: Date = new Date();

  @Property({
    columnType: 'timestamptz',
    defaultRaw: 'now()',
    onUpdate: () => new Date(),
  })
  updated_at: Date = new Date();

  @Property({ columnType: 'timestamptz', nullable: true })
  deletedAt?: Date;
}
