import { EntityRepository } from '@mikro-orm/core';
import { CpesEvaluation } from '../../database/entities';

export class CpesEvaluationRepository extends EntityRepository<CpesEvaluation> {}
