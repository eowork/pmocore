import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { UPRReport } from '../../database/entities/upr-report.entity';
import type { JwtPayload } from '../../common/interfaces';
import type { UprReportRepository } from '../repository/upr-report.repository';
import { UprStatus } from '../enums';
import type { UprReportUserRelation } from './upr-report-users';

/**
 * Access rules for a UPR report and everything that belongs to it (initiatives,
 * best practices, challenges/opportunities, future goals and attachments).
 *
 * Every service checks the parent report with these helpers instead of repeating the rules.
 *
 * Read:
 *   - The creator (created_by) and the preparer (prepared_by) see it in any status.
 *   - The assigned approver (approved_by) sees it once it is SUBMITTED, UNDER_REVIEW or
 *     APPROVED; drafts and returned reports are not theirs to look at yet.
 *   - Admin, SuperAdmin (role or is_superadmin flag) also see any other report, but only
 *     once its assigned approver has APPROVED it. Until then it stays with the users on
 *     the report.                                                              -> 403
 *
 * Write (a change to any section is a change to the report):
 *   1. Only the user who created the report (created_by) may change it.          -> 403
 *   2. Only while the report is DRAFT or RETURNED; after submission it is locked. -> 409
 */

// Roles that may read other users' reports (in ADMIN_VISIBLE_UPR_STATUSES). Spelled as in
// the JWT roles claim (the same names the @Roles decorators use).
export const UPR_ADMIN_ROLES: readonly string[] = ['SuperAdmin', 'Admin'];

// Statuses in which the assigned approver may read the report: from submission on.
export const APPROVER_VISIBLE_UPR_STATUSES: readonly UprStatus[] = [
  UprStatus.SUBMITTED,
  UprStatus.UNDER_REVIEW,
  UprStatus.APPROVED,
];

// Statuses in which an admin may read a report they are not on: only once it is approved.
export const ADMIN_VISIBLE_UPR_STATUSES: readonly UprStatus[] = [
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

// The relation ids are the foreign key values, so none of these checks needs a populate.

/** True if the user created the report or is named as its preparer. */
export function isReportAuthor(report: UPRReport, user: JwtPayload): boolean {
  return (
    report.created_by?.id === user.sub || report.prepared_by?.id === user.sub
  );
}

/** True if the user is the report's assigned approver. */
export function isReportApprover(report: UPRReport, user: JwtPayload): boolean {
  return !!report.approved_by && report.approved_by.id === user.sub;
}

/**
 * 403 unless the user created or prepares this report, is its approver and it is in
 * APPROVER_VISIBLE_UPR_STATUSES, or is an admin and it is in ADMIN_VISIBLE_UPR_STATUSES.
 * The list query applies the same rule.
 */
export function assertCanViewReport(report: UPRReport, user: JwtPayload): void {
  if (isReportAuthor(report, user)) return;
  if (
    isReportApprover(report, user) &&
    APPROVER_VISIBLE_UPR_STATUSES.includes(report.status)
  ) {
    return;
  }
  if (othersVisibleStatuses(user).includes(report.status)) return;

  if (isReportApprover(report, user)) {
    throw new ForbiddenException(
      'This UPR report has not been submitted for your approval yet',
    );
  }
  throw new ForbiddenException(
    isUprAdmin(user)
      ? 'Only APPROVED UPR reports of other users can be viewed'
      : 'You can only view UPR reports you created, prepare or approve',
  );
}

// A report can only be changed while it is with its preparer. Once submitted it is locked
// until a reviewer returns it.
export const EDITABLE_UPR_STATUSES: readonly UprStatus[] = [
  UprStatus.DRAFT,
  UprStatus.RETURNED,
];

/** 403 unless the signed-in user created the report. */
export function assertReportOwner(report: UPRReport, user: JwtPayload): void {
  if (report.created_by?.id !== user.sub) {
    throw new ForbiddenException(
      'Only the user who created this UPR report can change it',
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
 * Both checks, ownership first: someone who did not create the report always gets 403,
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
  populate: readonly UprReportUserRelation[] = [],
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
  populate: readonly UprReportUserRelation[] = [],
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
