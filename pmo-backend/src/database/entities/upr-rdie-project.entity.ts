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
import { RdieCategory, UprFundingType } from '../../upr-report/enums';
import { UprRdieProjectRepository } from '../../upr-report/repository/upr-rdie-project.repository';

/**
 * Annex A of the UPR (format 2): Status of Research and Development, Innovation and
 * Extension Projects.
 *
 * One row per project listed in the report. The PDF groups rows by category (Summary of
 * Research / Extension Projects), then fiscal_year (one "for F.Y." block per year, so
 * projects carried over from a previous year keep their own year), then funding_type
 * (Locally / Externally Funded Projects), then sort_order.
 *
 * Values are a snapshot taken for the report, not a live link to a project record, so a
 * submitted report never changes when the project is edited later.
 */
@Check({
  name: 'upr_rdie_projects_status_target_pct_check',
  expression: '"status_target_pct" >= 0 and "status_target_pct" <= 100',
})
@Check({
  name: 'upr_rdie_projects_status_actual_pct_check',
  expression: '"status_actual_pct" >= 0 and "status_actual_pct" <= 100',
})
@Check({
  name: 'upr_rdie_projects_dates_check',
  expression: '"target_completion" >= "date_started"',
})
@Check({
  name: 'upr_rdie_projects_total_cost_check',
  expression: '"total_cost" >= 0',
})
@Index({
  name: 'upr_rdie_projects_report_order_index',
  properties: [
    'report',
    'category',
    'fiscal_year',
    'funding_type',
    'sort_order',
  ],
})
@Filter({ name: 'notDeleted', cond: { deletedAt: null }, default: true })
@Entity({
  tableName: 'upr_rdie_projects',
  repository: () => UprRdieProjectRepository,
})
export class UprRdieProject {
  [EntityRepositoryType]?: UprRdieProjectRepository;

  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @ManyToOne(() => UPRReport, {
    fieldName: 'report_id',
    deleteRule: 'cascade',
    updateRule: 'cascade',
  })
  report!: UPRReport;

  @Enum({ items: () => RdieCategory, nativeEnumName: 'upr_rdie_category_enum' })
  category!: RdieCategory;

  @Enum({
    items: () => UprFundingType,
    nativeEnumName: 'upr_funding_type_enum',
  })
  funding_type!: UprFundingType;

  // The "Summary of ... for F.Y." year the project is listed under. Not necessarily the
  // report's own fiscal year: carried-over projects keep the year they belong to.
  @Property({ type: 'integer' })
  fiscal_year!: number;

  @Property({ type: 'text' })
  title!: string;

  // decimal comes back from pg as a string; kept as one to avoid float rounding.
  @Property({ columnType: 'decimal(15,2)', nullable: true })
  total_cost?: string;

  @Property({ type: 'string', length: 255, nullable: true })
  funding_source?: string;

  @Property({ type: 'string', length: 255, nullable: true })
  proponent?: string;

  @Property({ columnType: 'date', nullable: true })
  date_started?: string;

  @Property({ columnType: 'date', nullable: true })
  target_completion?: string;

  // Status: target and actual accomplishment rates (%), as of status_as_of.
  @Property({ columnType: 'decimal(5,2)', nullable: true })
  status_target_pct?: string;

  @Property({ columnType: 'decimal(5,2)', nullable: true })
  status_actual_pct?: string;

  @Property({ columnType: 'date', nullable: true })
  status_as_of?: string;

  @Property({ type: 'text', nullable: true })
  major_accomplishments?: string;

  @Property({ type: 'text', nullable: true })
  remarks?: string;

  @Property({ type: 'text', nullable: true })
  mov_link?: string;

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
