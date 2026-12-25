import {
  EntityRepository,
  QueryOrder,
  type FilterQuery,
  type QueryOrderMap,
} from '@mikro-orm/core';
// The entity binds this repository through its @Entity() options, so it is imported as a
// type only to avoid a require cycle.
import type { CpesEvaluation } from '../../database/entities/cpes-evaluation.entity';
import { ConstructionProject } from '../../database/entities/construction-project.entity';
import {
  CPES_EVALUATION_SORT_FIELDS,
  type QueryCpesEvaluationDto,
} from '../dto/cpes-evaluation.dto';

export class CpesEvaluationRepository extends EntityRepository<CpesEvaluation> {
  /**
   * One page of a construction project's evaluations, with their team leads loaded, plus
   * the total match count. Ties fall back to created_at, then id, so pages are stable.
   */
  async findByProjectPaginated(
    constructionProjectId: string,
    query: QueryCpesEvaluationDto,
  ): Promise<[CpesEvaluation[], number]> {
    const {
      page = 1,
      limit = 20,
      sort = 'date_of_visit',
      order = 'desc',
      status,
    } = query;

    const where: FilterQuery<CpesEvaluation> = {
      constructionProject: constructionProjectId,
    };
    if (status) where.status = status;

    const direction =
      order.toLowerCase() === 'asc' ? QueryOrder.ASC : QueryOrder.DESC;
    const orderBy: QueryOrderMap<CpesEvaluation>[] = [
      { [CPES_EVALUATION_SORT_FIELDS[sort]]: direction },
      { createdAt: QueryOrder.DESC },
      { id: QueryOrder.ASC },
    ];

    return this.findAndCount(where, {
      populate: ['teamLead'],
      orderBy,
      limit,
      offset: (page - 1) * limit,
    });
  }

  /**
   * One evaluation with its team lead loaded, or null. Evaluations of a soft-deleted
   * construction project count as missing, as they do in the list.
   */
  findOneWithTeamLead(id: string): Promise<CpesEvaluation | null> {
    return this.findOne(
      { id, constructionProject: { deletedAt: null } },
      { populate: ['teamLead'] },
    );
  }

  /** False for a missing or soft-deleted project (the notDeleted filter applies). */
  async projectExists(constructionProjectId: string): Promise<boolean> {
    const count = await this.getEntityManager().count(ConstructionProject, {
      id: constructionProjectId,
    });
    return count > 0;
  }
}
