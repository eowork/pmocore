import { ApiProperty } from '@nestjs/swagger';
import type { UPRReport } from '../../database/entities/upr-report.entity';
import type { UprInitiative } from '../../database/entities/upr-initiatives.entity';
import type { UprBestPractices } from '../../database/entities/upr-best-practices.entity';
import type { UprChallengesOpportunities } from '../../database/entities/upr-challenges-opportunities.entity';
import type { UprFutureGoal } from '../../database/entities/upr-future-goal.entity';
import { ChallengeOpportunityType } from '../enums';
import { UprReportResponseDto } from './upr-report-response.dto';
import { InitiativeResponseDto } from './initiative-response.dto';
import { BestPracticeResponseDto } from './best-practice.dto';
import { ChallengeOpportunityResponseDto } from './challenge-opportunity.dto';
import { FutureGoalResponseDto } from './future-goal.dto';

/** The rows of every section of one report, each list already in form order. */
export interface UprReportSections {
  initiatives: UprInitiative[];
  best_practices: UprBestPractices[];
  challenges_opportunities: UprChallengesOpportunities[];
  future_goals: UprFutureGoal[];
}

/**
 * A report with every section, for GET /upr-report/:id/full.
 *
 * Challenges and opportunities are split into two arrays because the form shows them as two
 * separate lists, each numbered by its own sort_order.
 */
export class UprReportFullResponseDto extends UprReportResponseDto {
  @ApiProperty({ type: [InitiativeResponseDto] })
  initiatives!: InitiativeResponseDto[];

  @ApiProperty({ type: [BestPracticeResponseDto] })
  best_practices!: BestPracticeResponseDto[];

  @ApiProperty({ type: [ChallengeOpportunityResponseDto] })
  challenges!: ChallengeOpportunityResponseDto[];

  @ApiProperty({ type: [ChallengeOpportunityResponseDto] })
  opportunities!: ChallengeOpportunityResponseDto[];

  @ApiProperty({ type: [FutureGoalResponseDto] })
  future_goals!: FutureGoalResponseDto[];

  static fromEntities(
    report: UPRReport,
    sections: UprReportSections,
  ): UprReportFullResponseDto {
    const items = sections.challenges_opportunities.map((i) =>
      ChallengeOpportunityResponseDto.fromEntity(i),
    );

    return {
      ...UprReportResponseDto.fromEntity(report),
      initiatives: sections.initiatives.map((i) =>
        InitiativeResponseDto.fromEntity(i),
      ),
      best_practices: sections.best_practices.map((p) =>
        BestPracticeResponseDto.fromEntity(p),
      ),
      challenges: items.filter(
        (i) => i.item_type === ChallengeOpportunityType.CHALLENGE,
      ),
      opportunities: items.filter(
        (i) => i.item_type === ChallengeOpportunityType.OPPORTUNITY,
      ),
      future_goals: sections.future_goals.map((g) =>
        FutureGoalResponseDto.fromEntity(g),
      ),
    };
  }
}
