import {
  EntityRepositoryType,
  Entity,
  Enum,
  Filter,
  Index,
  ManyToOne,
  PrimaryKey,
  Property,
} from '@mikro-orm/core';
import { UPRReport } from './upr-report.entity';
import { ChallengeOpportunityType } from '../../upr-report/enums';
import { UprChallengesOpportunitiesRepository } from '../../upr-report/repository/upr-challenges-opportunities.repository';

@Filter({ name: 'notDeleted', cond: { deletedAt: null }, default: true })
@Entity({
  tableName: 'upr_challenges_opportunities',
  repository: () => UprChallengesOpportunitiesRepository,
})
export class UprChallengesOpportunities {
  // Types em.getRepository() as the custom repository.
  [EntityRepositoryType]?: UprChallengesOpportunitiesRepository;

  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  // Indexed because these rows are only ever read through their parent report.
  @Index()
  @ManyToOne(() => UPRReport, {
    fieldName: 'report_id',
    deleteRule: 'cascade',
    updateRule: 'cascade',
  })
  report!: UPRReport;

  @Enum({
    items: () => ChallengeOpportunityType,
    nativeEnumName: 'challenge_opportunity_type_enum',
  })
  item_type!: ChallengeOpportunityType;

  @Property({ type: 'text' })
  description!: string;

  @Property({ type: 'integer' })
  sort_order!: number;

  @Property({ columnType: 'timestamptz', nullable: true })
  deletedAt?: Date;
}
