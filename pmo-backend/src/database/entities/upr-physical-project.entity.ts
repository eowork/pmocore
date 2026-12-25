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
import { ConstructionProject } from './construction-project.entity';
import { RepairProject } from './repair-project.entity';
import { UprFundingType, UprPhysicalAnnex } from '../../upr-report/enums';
import { UprPhysicalProjectRepository } from '../../upr-report/repository/upr-physical-project.repository';

/**
 * Annexes B and C of the UPR (format 2), which share almost every column:
 *  - INFRASTRUCTURE (Annex B): Status of Infrastructure Projects, split into Locally and
 *    Externally Funded Projects, with a Remarks column.
 *  - REPAIR (Annex C): Status of Repair, Maintenance, and Fabrication Projects, a single
 *    list with a "Details of Repair/Maintenance/Fabrication" column instead of Remarks.
 *
 * The PDF groups rows by annex, then fiscal_year (one "for F.Y." block per year), then
 * funding_type (Annex B only), then sort_order.
 *
 * Values are a snapshot for the report. construction_project / repair_project optionally
 * record which project a row was prefilled from; editing that project later does not
 * change the report.
 */
@Check({
  name: 'upr_physical_projects_annex_fields_check',
  expression:
    '("annex" = \'INFRASTRUCTURE\' and "funding_type" is not null and "details" is null and "repair_project_id" is null) or ("annex" = \'REPAIR\' and "funding_type" is null and "remarks" is null and "construction_project_id" is null)',
})
@Check({
  name: 'upr_physical_projects_status_target_pct_check',
  expression: '"status_target_pct" >= 0 and "status_target_pct" <= 100',
})
@Check({
  name: 'upr_physical_projects_status_actual_pct_check',
  expression: '"status_actual_pct" >= 0 and "status_actual_pct" <= 100',
})
@Check({
  name: 'upr_physical_projects_original_cost_check',
  expression: '"original_cost" >= 0',
})
@Check({
  name: 'upr_physical_projects_revised_cost_check',
  expression: '"revised_cost" >= 0',
})
@Check({
  name: 'upr_physical_projects_original_completion_check',
  expression: '"original_completion" >= "date_started"',
})
@Check({
  name: 'upr_physical_projects_revised_completion_check',
  expression: '"revised_completion" >= "date_started"',
})
@Index({
  name: 'upr_physical_projects_report_order_index',
  properties: ['report', 'annex', 'fiscal_year', 'funding_type', 'sort_order'],
})
@Filter({ name: 'notDeleted', cond: { deletedAt: null }, default: true })
@Entity({
  tableName: 'upr_physical_projects',
  repository: () => UprPhysicalProjectRepository,
})
export class UprPhysicalProject {
  [EntityRepositoryType]?: UprPhysicalProjectRepository;

  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @ManyToOne(() => UPRReport, {
    fieldName: 'report_id',
    deleteRule: 'cascade',
    updateRule: 'cascade',
  })
  report!: UPRReport;

  @Enum({
    items: () => UprPhysicalAnnex,
    nativeEnumName: 'upr_physical_annex_enum',
  })
  annex!: UprPhysicalAnnex;

  // Required for INFRASTRUCTURE, always null for REPAIR (Annex C has no funding split).
  @Enum({
    items: () => UprFundingType,
    nativeEnumName: 'upr_funding_type_enum',
    nullable: true,
  })
  funding_type?: UprFundingType;

  // The "Summary of ... for F.Y." year the project is listed under.
  @Property({ type: 'integer' })
  fiscal_year!: number;

  @Property({ type: 'text' })
  title!: string;

  // Total Contract/Project Cost. decimal comes back from pg as a string; kept as one to
  // avoid float rounding.
  @Property({ columnType: 'decimal(15,2)', nullable: true })
  original_cost?: string;

  @Property({ columnType: 'decimal(15,2)', nullable: true })
  revised_cost?: string;

  // Variation Order No. printed below the revised cost.
  @Property({ type: 'string', length: 100, nullable: true })
  revised_cost_vo_no?: string;

  @Property({ columnType: 'date', nullable: true })
  date_started?: string;

  // The contractor, or the implementing office/unit when no contractor is involved.
  @Property({ type: 'string', length: 255, nullable: true })
  contractor?: string;

  // Target Date of Completion.
  @Property({ columnType: 'date', nullable: true })
  original_completion?: string;

  @Property({ columnType: 'date', nullable: true })
  revised_completion?: string;

  // Variation Order No. printed below the revised contract duration.
  @Property({ type: 'string', length: 100, nullable: true })
  revised_completion_vo_no?: string;

  // Status: target and actual accomplishment rates (%), as of status_as_of.
  @Property({ columnType: 'decimal(5,2)', nullable: true })
  status_target_pct?: string;

  @Property({ columnType: 'decimal(5,2)', nullable: true })
  status_actual_pct?: string;

  @Property({ columnType: 'date', nullable: true })
  status_as_of?: string;

  // Annex B only.
  @Property({ type: 'text', nullable: true })
  remarks?: string;

  // Annex C only: Details of Repair/Maintenance/Fabrication.
  @Property({ type: 'text', nullable: true })
  details?: string;

  @Property({ type: 'text', nullable: true })
  mov_link?: string;

  // Source records a row was prefilled from (INFRASTRUCTURE / REPAIR respectively).
  // set null: deleting the source project keeps the report's snapshot.
  @Index()
  @ManyToOne(() => ConstructionProject, {
    fieldName: 'construction_project_id',
    nullable: true,
    deleteRule: 'set null',
    updateRule: 'cascade',
  })
  construction_project?: ConstructionProject;

  @Index()
  @ManyToOne(() => RepairProject, {
    fieldName: 'repair_project_id',
    nullable: true,
    deleteRule: 'set null',
    updateRule: 'cascade',
  })
  repair_project?: RepairProject;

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
