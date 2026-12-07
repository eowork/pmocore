import { EntityRepository } from '@mikro-orm/postgresql';
import { QueryOrder } from '@mikro-orm/core';
import type { UprReportStatusHistory } from '../../database/entities/upr-report-status-history.entity';

export class UprReportStatusHistoryRepository extends EntityRepository<UprReportStatusHistory> {
  /**
   * A report's status history, oldest first (id breaks ties between rows written in the
   * same instant), with the user who made each change.
   */
  async findByReport(reportId: string): Promise<UprReportStatusHistory[]> {
    return this.find(
      { report: reportId },
      {
        populate: ['changed_by'],
        orderBy: [{ created_at: QueryOrder.ASC }, { id: QueryOrder.ASC }],
      },
    );
  }
}
