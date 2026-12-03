import { EntityRepository } from '@mikro-orm/postgresql';
import { QueryOrder, type FilterQuery } from '@mikro-orm/core';
import type { UPRReport } from '../../database/entities/upr-report.entity';
import type { QueryUprReportDto } from '../dto';

// Escapes the LIKE wildcards so a search for "50%" matches the literal text.
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export interface FindAllUprReportOptions {
  /**
   * When set, only reports prepared by this user are returned. The caller owns the policy
   * decision (who may see everything); the repository only applies the restriction.
   */
  preparedById?: string;
}

export class UprReportRepository extends EntityRepository<UPRReport> {
  /**
   * One page of UPR reports plus the total match count, for pagination.
   *
   * Uses findAndCount, so the ORM runs the page query and the count query with the same
   * filters. Soft-deleted reports are excluded by the entity's default notDeleted filter.
   * prepared_by is populated so the service can show who prepared each report.
   */
  async findAllPaginated(
    query: QueryUprReportDto,
    options: FindAllUprReportOptions = {},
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

    const where: FilterQuery<UPRReport> = {};
    if (options.preparedById) where.prepared_by = options.preparedById;
    if (status) where.status = status;
    if (fiscal_year !== undefined) where.fiscal_year = fiscal_year;
    if (quarter !== undefined) where.quarter = quarter;
    if (office_name) {
      where.office_name = { $ilike: `%${escapeLike(office_name)}%` };
    }

    const direction =
      order.toLowerCase() === 'asc' ? QueryOrder.ASC : QueryOrder.DESC;

    return this.findAndCount(where, {
      populate: ['prepared_by'],
      // id breaks ties so rows with the same sort value keep a stable order across pages.
      orderBy: [{ [sort]: direction }, { id: QueryOrder.ASC }],
      limit,
      offset: (page - 1) * limit,
    });
  }
}
