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
 *   - Admin, SuperAdmin (role or is_superadmin flag) see every report.
 *   - Everyone else sees only the reports they prepared.                        -> 403
 *
 * Write (a change to any section is a change to the report):
 *   1. Only the user who prepared the report (prepared_by) may change it.        -> 403
 *   2. Only while the report is DRAFT or RETURNED; after submission it is locked. -> 409
 */

// Roles that may read every UPR report, not just their own. Spelled as in the JWT roles
// claim (the same names the @Roles decorators use).
export const UPR_FULL_READ_ROLES: readonly string[] = ['SuperAdmin', 'Admin'];

/** True when the user may read every report: superadmin flag, or a full-read role. */
export function canViewAllReports(user: JwtPayload): boolean {
  return (
    user.is_superadmin === true ||
    (user.roles ?? []).some((role) => UPR_FULL_READ_ROLES.includes(role))
  );
}

/** 403 unless the user may read this report: full-read access, or they prepared it. */
export function assertCanViewReport(report: UPRReport, user: JwtPayload): void {
  if (canViewAllReports(user)) return;

  // prepared_by.id is the foreign key value; no populate is needed for this check.
  if (report.prepared_by?.id !== user.sub) {
    throw new ForbiddenException('You can only view UPR reports you prepared');
  }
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
