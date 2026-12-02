import { EntityRepository } from '@mikro-orm/postgresql';
import { QueryOrder, type FilterQuery } from '@mikro-orm/core';
import type { UprChallengesOpportunities } from '../../database/entities/upr-challenges-opportunities.entity';
import type { ChallengeOpportunityType } from '../enums';

/**
 * Challenges and opportunities share one table but are two separate lists on the form, so
 * sort_order is scoped to (report, item_type): each list is numbered 1..n on its own.
 */
export class UprChallengesOpportunitiesRepository extends EntityRepository<UprChallengesOpportunities> {
  /**
   * Live rows of a report in form order: challenges before opportunities (item_type), then
   * sort_order, then id to keep ties stable. Pass itemType for just one list.
   */
  async findByReport(
    reportId: string,
    itemType?: ChallengeOpportunityType,
  ): Promise<UprChallengesOpportunities[]> {
    const where: FilterQuery<UprChallengesOpportunities> = { report: reportId };
    if (itemType) where.item_type = itemType;

    return this.find(where, {
      orderBy: [
        { item_type: QueryOrder.ASC },
        { sort_order: QueryOrder.ASC },
        { id: QueryOrder.ASC },
      ],
    });
  }

  /** One past the highest live sort_order in that report's list of itemType, or 1. */
  async nextSortOrder(
    reportId: string,
    itemType: ChallengeOpportunityType,
  ): Promise<number> {
    const last = await this.findOne(
      { report: reportId, item_type: itemType },
      { orderBy: { sort_order: QueryOrder.DESC }, fields: ['sort_order'] },
    );
    return (last?.sort_order ?? 0) + 1;
  }
}
