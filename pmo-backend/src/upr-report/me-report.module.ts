import { Module } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { MeReportController } from './controller/me-report.controller';
import { MeReportService } from './services/me-report.service';
import {
  UprAttachment,
  UprBestPractices,
  UprChallengesOpportunities,
  UprFutureGoal,
  UprInitiative,
  UPRReport,
  UprRdieProject,
  UprPhysicalProject,
  UprFinancialSummary,
  UprFundUtilization,
  UprCatchUpPlan,
  UprReportStatusHistory,
} from '../database/entities';
import { InitiativeService } from './services/initiative.service';
import { InitiativeController } from './controller/initiative.controller';
import { BestPracticesService } from './services/best-practices.service';
import { BestPracticesController } from './controller/best-practices.controller';
import { ChallengesOpportunityService } from './services/challenges-opportunity.service';
import { ChallengesOpportunityController } from './controller/challenges-opportunity.controller';
import { FutureGoalService } from './services/future-goal.service';
import { FutureGoalController } from './controller/future-goal.controller';
import { RdieProjectService } from './services/rdie-project.service';
import { RdieProjectController } from './controller/rdie-project.controller';
import { PhysicalProjectService } from './services/physical-project.service';
import { PhysicalProjectController } from './controller/physical-project.controller';
import { FinancialSummaryService } from './services/financial-summary.service';
import { FinancialSummaryController } from './controller/financial-summary.controller';
import { FundUtilizationService } from './services/fund-utilization.service';
import { FundUtilizationController } from './controller/fund-utilization.controller';
import { CatchUpPlanService } from './services/catch-up-plan.service';
import { CatchUpPlanController } from './controller/catch-up-plan.controller';

@Module({
  imports: [
    MikroOrmModule.forFeature([
      UPRReport,
      UprInitiative,
      UprBestPractices,
      UprChallengesOpportunities,
      UprFutureGoal,
      UprAttachment,
      UprReportStatusHistory,
      UprRdieProject,
      UprPhysicalProject,
      UprFinancialSummary,
      UprFundUtilization,
      UprCatchUpPlan,
    ]),
  ],
  providers: [
    MeReportService,
    InitiativeService,
    BestPracticesService,
    ChallengesOpportunityService,
    FutureGoalService,
    RdieProjectService,
    PhysicalProjectService,
    FinancialSummaryService,
    FundUtilizationService,
    CatchUpPlanService,
  ],
  controllers: [
    MeReportController,
    InitiativeController,
    BestPracticesController,
    ChallengesOpportunityController,
    FutureGoalController,
    RdieProjectController,
    PhysicalProjectController,
    FinancialSummaryController,
    FundUtilizationController,
    CatchUpPlanController,
  ],
})
export class MeReportModule {}
