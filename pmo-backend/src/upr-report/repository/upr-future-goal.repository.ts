import { EntityRepository } from '@mikro-orm/postgresql';
import type { UprFutureGoal } from '../../database/entities/upr-future-goal.entity';

export class UprFutureGoalRepository extends EntityRepository<UprFutureGoal> {}
