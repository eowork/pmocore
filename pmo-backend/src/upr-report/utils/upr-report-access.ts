import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { UPRReport } from '../../database/entities/upr-report.entity';
import type { JwtPayload } from '../../common/interfaces';
import type { UprReportRepository } from '../repository/upr-report.repository';
import { UprStatus } from '../enums';

/**
 * Access rules for a UPR report and everything that belongs to it (initiatives,
 * best practices, challenges/opportunities, future goals and attachments).
 *
 * Every service checks the parent report with these helpers instead of repeating the rules.
 *
 * Read:
 *   - Everyone sees the reports they prepared, in any status.
 *   - Admin, SuperAdmin (role or is_superadmin flag) also see other users' reports once
 *     they are SUBMITTED, UNDER_REVIEW or APPROVED. Drafts and returned reports stay
 *     private to their preparer.                                            -> 403
 *
 * Write (a change to any section is a change to the report):
 *   1. Only the user who prepared the report (prepared_by) may change it.        -> 403
 *   2. Only while the report is DRAFT or RETURNED; after submission it is locked. -> 409
 */

// Roles that may read other users' reports (in ADMIN_VISIBLE_UPR_STATUSES). Spelled as in
// the JWT roles claim (the same names the @Roles decorators use).
export const UPR_ADMIN_ROLES: readonly string[] = ['SuperAdmin', 'Admin'];

// Statuses in which an admin may read a report someone else prepared.
export const ADMIN_VISIBLE_UPR_STATUSES: readonly UprStatus[] = [
  UprStatus.SUBMITTED,
  UprStatus.UNDER_REVIEW,
  UprStatus.APPROVED,
];

/** True for the superadmin flag or an admin role. */
export function isUprAdmin(user: JwtPayload): boolean {
  return (
    user.is_superadmin === true ||
    (user.roles ?? []).some((role) => UPR_ADMIN_ROLES.includes(role))
  );
}

/**
 * The statuses in which this user may read reports prepared by other users: the
 * admin-visible ones for an admin, none for anyone else. Their own reports are always
 * visible. The list endpoint turns this into its query; assertCanViewReport applies the
 * same rule to a single report, so the two cannot drift apart.
 */
export function othersVisibleStatuses(user: JwtPayload): readonly UprStatus[] {
  return isUprAdmin(user) ? ADMIN_VISIBLE_UPR_STATUSES : [];
}

/**
 * 403 unless the user prepared this report, or is an admin and it is in
 * ADMIN_VISIBLE_UPR_STATUSES.
 */
export function assertCanViewReport(report: UPRReport, user: JwtPayload): void {
  // prepared_by.id is the foreign key value; no populate is needed for this check.
  if (report.prepared_by?.id === user.sub) return;
  if (othersVisibleStatuses(user).includes(report.status)) return;

  throw new ForbiddenException(
    isUprAdmin(user)
      ? 'Only SUBMITTED, UNDER_REVIEW or APPROVED UPR reports of other users can be viewed'
      : 'You can only view UPR reports you prepared',
  );
}

// A report can only be changed while it is with its preparer. Once submitted it is locked
// until a reviewer returns it.
export const EDITABLE_UPR_STATUSES: readonly UprStatus[] = [
  UprStatus.DRAFT,
  UprStatus.RETURNED,
];

/** 403 unless the signed-in user prepared the report. */
export function assertReportOwner(report: UPRReport, user: JwtPayload): void {
  // prepared_by.id is the foreign key value, so it is set even when the user row itself is
  // not loaded; no populate is needed for this check.
  if (report.prepared_by?.id !== user.sub) {
    throw new ForbiddenException(
      'Only the user who prepared this UPR report can change it',
    );
  }
}

/** 409 unless the report is still DRAFT or RETURNED. */
export function assertReportEditable(report: UPRReport): void {
  if (!EDITABLE_UPR_STATUSES.includes(report.status)) {
    throw new ConflictException(
      `UPR report is ${report.status} and is locked; only DRAFT or RETURNED reports can be changed`,
    );
  }
}

/**
 * Both checks, ownership first: someone who did not prepare the report always gets 403,
 * whatever its status.
 *
 * Use this when the report is already loaded.
 */
export function assertCanModifyReport(
  report: UPRReport,
  user: JwtPayload,
): void {
  assertReportOwner(report, user);
  assertReportEditable(report);
}

/**
 * Load a report by id and check the user may read it. Use it before returning the report
 * or any of its sections.
 *
 * 404 if the report does not exist or is soft-deleted (the notDeleted filter hides it),
 * then 403 as in assertCanViewReport.
 */
export async function findViewableReport(
  reportRepository: UprReportRepository,
  reportId: string,
  user: JwtPayload,
  populate: readonly 'prepared_by'[] = [],
): Promise<UPRReport> {
  const report = await reportRepository.findOne(
    { id: reportId },
    { populate: [...populate] },
  );
  if (!report) {
    throw new NotFoundException(`UPR report ${reportId} not found`);
  }

  assertCanViewReport(report, user);
  return report;
}

/**
 * Load a report by id and check the user may change it. Returns the report so the caller can
 * attach a section to it or update it.
 *
 * For section services: pass the report id from the route, or from the section row
 * (e.g. `initiative.report.id`), and the UprReportRepository injected into that service.
 *
 * 404 if the report does not exist or is soft-deleted (the notDeleted filter hides it),
 * then 403 / 409 as in assertCanModifyReport.
 */
export async function findModifiableReport(
  reportRepository: UprReportRepository,
  reportId: string,
  user: JwtPayload,
  populate: readonly 'prepared_by'[] = [],
): Promise<UPRReport> {
  const report = await reportRepository.findOne(
    { id: reportId },
    { populate: [...populate] },
  );
  if (!report) {
    throw new NotFoundException(`UPR report ${reportId} not found`);
  }

  assertCanModifyReport(report, user);
  return report;
}
