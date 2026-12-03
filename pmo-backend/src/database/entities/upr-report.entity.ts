import {
  EntityRepositoryType,
  Check,
  Entity,
  Enum,
  Filter,
  Index,
  ManyToOne,
  PrimaryKey,
  Property,
} from '@mikro-orm/core';
import { UprStatus } from '../../upr-report/enums';
import { User } from './user.entity';
import { UprReportRepository } from '../../upr-report/repository/upr-report.repository';

// CreateUprReportDto also checks the quarter, but that only covers values arriving through
// the API. The check constraint keeps seeds, scripts and direct SQL honest.
@Check({
  name: 'upr_reports_quarter_check',
  expression: '"quarter" between 1 and 4',
})
// One report per office per quarter. Written as a partial unique index rather than a
// unique constraint so a soft-deleted report does not block a replacement.
@Index({
  name: 'uq_upr_reports_office_period',
  expression:
    'create unique index "uq_upr_reports_office_period" on "upr_reports" ("office_name", "fiscal_year", "quarter") where "deleted_at" is null',
})
@Filter({ name: 'notDeleted', cond: { deletedAt: null }, default: true })
@Entity({ tableName: 'upr_reports', repository: () => UprReportRepository })
export class UPRReport {
  // Types em.getRepository() as the custom repository.
  [EntityRepositoryType]?: UprReportRepository;

  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @Property({ type: 'string', length: 150 })
  office_name!: string;

  @Property({ type: 'integer' })
  fiscal_year!: number;

  @Property({ type: 'integer' })
  quarter!: number;

  @Property({ type: 'text' })
  unit_office_profile!: string;

  @Property({ type: 'text' })
  quality_objective!: string;

  @Enum({
    items: () => UprStatus,
    nativeEnumName: 'upr_status_enum',
    default: UprStatus.DRAFT,
  })
  status: UprStatus = UprStatus.DRAFT;

  // The account that created the report. Owns it: only this user may edit or submit it.
  // restrict, not cascade: a report is an official record and must outlive the account
  // that filed it. Removing a user with reports has to be a deliberate, separate decision.
  @Index()
  @ManyToOne(() => User, {
    fieldName: 'created_by',
    deleteRule: 'restrict',
    updateRule: 'cascade',
  })
  created_by!: User;

  // The user named as preparer on the form. Can see the report even if someone else created
  // it. restrict for the same reason as created_by.
  @Index()
  @ManyToOne(() => User, {
    fieldName: 'prepared_by',
    deleteRule: 'restrict',
    updateRule: 'cascade',
  })
  prepared_by!: User;

  // The user named as approver. Allowed to approve this report even without an admin role.
  // null until one is assigned.
  @Index()
  @ManyToOne(() => User, {
    fieldName: 'approved_by',
    nullable: true,
    deleteRule: 'restrict',
    updateRule: 'cascade',
  })
  approved_by?: User;

  @Property({ columnType: 'timestamptz', defaultRaw: 'now()' })
  created_at: Date = new Date();

  @Property({
    columnType: 'timestamptz',
    onUpdate: () => new Date(),
    nullable: true,
  })
  updated_at?: Date;

  @Property({ columnType: 'timestamptz', nullable: true })
  deletedAt?: Date;
}
