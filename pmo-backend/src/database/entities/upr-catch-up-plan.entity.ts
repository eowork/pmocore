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
import { UprAppropriationType } from '../../upr-report/enums';
import { UprCatchUpPlanRepository } from '../../upr-report/repository/upr-catch-up-plan.repository';

/**
 * Annex D.5 of the UPR (format 2): Catch-up Plan for Financial, Reasons for
 * Underspending, Facilitating Factors, and Ways Forward.
 *
 * One row per line under Current or Continuing Appropriations. Each row holds the PS,
 * MOOE and CO amounts of Appropriations, Allotment and Unreleased, plus the four
 * narrative columns. The three TOTAL columns are computed when the PDF is built.
 * Unreleased is entered, not derived from appropriation - allotment, so the form can
 * show the figure the budget office reports.
 */
@Check({
  name: 'upr_catch_up_plans_amounts_check',
  expression:
    '"appropriation_ps" >= 0 and "appropriation_mooe" >= 0 and "appropriation_co" >= 0 and "allotment_ps" >= 0 and "allotment_mooe" >= 0 and "allotment_co" >= 0 and "unreleased_ps" >= 0 and "unreleased_mooe" >= 0 and "unreleased_co" >= 0',
})
@Index({
  name: 'upr_catch_up_plans_report_order_index',
  properties: ['report', 'appropriation_type', 'sort_order'],
})
@Filter({ name: 'notDeleted', cond: { deletedAt: null }, default: true })
@Entity({
  tableName: 'upr_catch_up_plans',
  repository: () => UprCatchUpPlanRepository,
})
export class UprCatchUpPlan {
  [EntityRepositoryType]?: UprCatchUpPlanRepository;

  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @ManyToOne(() => UPRReport, {
    fieldName: 'report_id',
    deleteRule: 'cascade',
    updateRule: 'cascade',
  })
  report!: UPRReport;

  @Enum({
    items: () => UprAppropriationType,
    nativeEnumName: 'upr_appropriation_type_enum',
  })
  appropriation_type!: UprAppropriationType;

  // The "FY 202__" the appropriation belongs to: usually the report's year for current
  // appropriations and an earlier year for continuing ones.
  @Property({ type: 'integer' })
  fiscal_year!: number;

  // decimal comes back from pg as a string; kept as one to avoid float rounding.
  @Property({ columnType: 'decimal(15,2)', nullable: true })
  appropriation_ps?: string;

  @Property({ columnType: 'decimal(15,2)', nullable: true })
  appropriation_mooe?: string;

  @Property({ columnType: 'decimal(15,2)', nullable: true })
  appropriation_co?: string;

  @Property({ columnType: 'decimal(15,2)', nullable: true })
  allotment_ps?: string;

  @Property({ columnType: 'decimal(15,2)', nullable: true })
  allotment_mooe?: string;

  @Property({ columnType: 'decimal(15,2)', nullable: true })
  allotment_co?: string;

  @Property({ columnType: 'decimal(15,2)', nullable: true })
  unreleased_ps?: string;

  @Property({ columnType: 'decimal(15,2)', nullable: true })
  unreleased_mooe?: string;

  @Property({ columnType: 'decimal(15,2)', nullable: true })
  unreleased_co?: string;

  @Property({ type: 'text', nullable: true })
  reasons_underspending?: string;

  @Property({ type: 'text', nullable: true })
  catch_up_plans?: string;

  @Property({ type: 'text', nullable: true })
  facilitating_factors?: string;

  @Property({ type: 'text', nullable: true })
  ways_forward?: string;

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
