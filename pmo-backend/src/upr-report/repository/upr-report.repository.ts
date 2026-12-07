import { EntityRepository } from '@mikro-orm/postgresql';
import { QueryOrder, type FilterQuery } from '@mikro-orm/core';
import type { UPRReport } from '../../database/entities/upr-report.entity';
import type { QueryUprReportDto } from '../dto';
import type { UprStatus } from '../enums';
import { UPR_REPORT_USERS } from '../utils/upr-report-users';

// Escapes the LIKE wildcards so a search for "50%" matches the literal text.
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export interface FindAllUprReportOptions {
  /**
   * Who is listing. Reports they created or prepare are always included; reports they are
   * the approver of when the status is in approverVisibleStatuses; any other report when
   * its status is in othersVisibleStatuses (none if empty). The caller owns the policy
   * decision; the repository only applies it.
   */
  viewer: {
    userId: string;
    approverVisibleStatuses: readonly UprStatus[];
    othersVisibleStatuses: readonly UprStatus[];
  };
}

export class UprReportRepository extends EntityRepository<UPRReport> {
  /**
   * One page of UPR reports plus the total match count, for pagination.
   *
   * Uses findAndCount, so the ORM runs the page query and the count query with the same
   * filters. Soft-deleted reports are excluded by the entity's default notDeleted filter.
   * The report's users (creator, preparer, approver) are populated for the response.
   */
  async findAllPaginated(
    query: QueryUprReportDto,
    options: FindAllUprReportOptions,
  ): Promise<[UPRReport[], number]> {
    const {
      page = 1,
      limit = 20,
      sort = 'created_at',
      order = 'desc',
      status,
      fiscal_year,
      quarter,
      office_name,
    } = query;

    const { userId, approverVisibleStatuses, othersVisibleStatuses } =
      options.viewer;

    // Visibility, any of:
    //   1. the user created the report;
    //   2. the user is its preparer;
    //   3. the user is its approver and the status is approver-visible;
    //   4. the status is other-visible (admins: APPROVED).
    // The other filters below are ANDed with it.
    const visibility: FilterQuery<UPRReport>[] = [
      { created_by: userId },
      { prepared_by: userId },
    ];
    if (approverVisibleStatuses.length > 0) {
      visibility.push({
        approved_by: userId,
        status: { $in: [...approverVisibleStatuses] },
      });
    }
    if (othersVisibleStatuses.length > 0) {
      visibility.push({ status: { $in: [...othersVisibleStatuses] } });
    }
    const where: FilterQuery<UPRReport> = { $or: visibility };
    if (status) where.status = status;
    if (fiscal_year !== undefined) where.fiscal_year = fiscal_year;
    if (quarter !== undefined) where.quarter = quarter;
    if (office_name) {
      where.office_name = { $ilike: `%${escapeLike(office_name)}%` };
    }

    const direction =
      order.toLowerCase() === 'asc' ? QueryOrder.ASC : QueryOrder.DESC;

    return this.findAndCount(where, {
      populate: [...UPR_REPORT_USERS],
      // id breaks ties so rows with the same sort value keep a stable order across pages.
      orderBy: [{ [sort]: direction }, { id: QueryOrder.ASC }],
      limit,
      offset: (page - 1) * limit,
    });
  }

  /**
   * Move a report to status `to`, but only if it is still in one of `from`. A single
   * conditional UPDATE (WHERE id = ? AND status IN (...)), so when two requests race for the
   * same report only one succeeds. Returns false when no row matched: the report was
   * deleted or its status changed since it was read.
   *
   * nativeUpdate bypasses the entity's onUpdate hook, so updated_at is set here.
   */
  async transitionStatus(
    id: string,
    from: readonly UprStatus[],
    to: UprStatus,
    changes: Partial<Pick<UPRReport, 'approved_by'>> = {},
  ): Promise<boolean> {
    // changes (e.g. approved_by on approve) are written in the same conditional update, so
    // they are only saved when the status change itself goes through.
    const affected = await this.nativeUpdate(
      { id, status: { $in: [...from] } },
      { ...changes, status: to, updated_at: new Date() },
    );
    return affected > 0;
  }
}
