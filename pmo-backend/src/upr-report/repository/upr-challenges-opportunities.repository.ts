import { EntityRepository } from '@mikro-orm/postgresql';
import type { UprChallengesOpportunities } from '../../database/entities';

export class UprChallengesOpportunitiesRepository extends EntityRepository<UprChallengesOpportunities> {}
