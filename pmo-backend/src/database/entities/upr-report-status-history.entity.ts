import {
  Entity,
  EntityRepositoryType,
  Enum,
  Index,
  ManyToOne,
  PrimaryKey,
  Property,
} from '@mikro-orm/core';
import { UPRReport } from './upr-report.entity';
import { User } from './user.entity';
import { UprStatus } from '../../upr-report/enums';
import { UprReportStatusHistoryRepository } from '../../upr-report/repository/upr-report-status-history.repository';

/**
 * One status change of a UPR report: who moved it from which status to which, when, and why.
 * Rows are only ever inserted (an audit trail); they are never updated or soft-deleted.
 *
 * The report's creation is recorded too, as from_status null -> DRAFT.
 */
// Rows are read per report in time order, so one composite index serves both the lookup and
// the sort (and the report_id foreign key).
@Index({ properties: ['report', 'created_at'] })
@Entity({
  tableName: 'upr_report_status_history',
  repository: () => UprReportStatusHistoryRepository,
})
export class UprReportStatusHistory {
  // Types em.getRepository() as the custom repository.
  [EntityRepositoryType]?: UprReportStatusHistoryRepository;

  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  // cascade only matters for a hard delete; reports are normally soft-deleted, and their
  // history stays.
  @ManyToOne(() => UPRReport, {
    fieldName: 'report_id',
    deleteRule: 'cascade',
    updateRule: 'cascade',
  })
  report!: UPRReport;

  // null for the creation entry.
  @Enum({
    items: () => UprStatus,
    nativeEnumName: 'upr_status_enum',
    nullable: true,
  })
  from_status?: UprStatus;

  @Enum({ items: () => UprStatus, nativeEnumName: 'upr_status_enum' })
  to_status!: UprStatus;

  // restrict: the person who approved or returned a report is part of the record, so the
  // account cannot be hard-deleted while history points at it.
  @Index()
  @ManyToOne(() => User, {
    fieldName: 'changed_by',
    deleteRule: 'restrict',
    updateRule: 'cascade',
  })
  changed_by!: User;

  // Required when a report is returned (the preparer needs to know what to fix); optional
  // for the other actions.
  @Property({ type: 'text', nullable: true })
  remarks?: string;

  @Property({ columnType: 'timestamptz', defaultRaw: 'now()' })
  created_at: Date = new Date();
}
