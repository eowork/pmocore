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
} from '../database/entities';
import { InitiativeService } from './services/initiative.service';
import { InitiativeController } from './controller/initiative.controller';
import { BestPracticesService } from './services/best-practices.service';
import { BestPracticesController } from './controller/best-practices.controller';

@Module({
  imports: [
    MikroOrmModule.forFeature([
      UPRReport,
      UprInitiative,
      UprBestPractices,
      UprChallengesOpportunities,
      UprFutureGoal,
      UprAttachment,
    ]),
  ],
  providers: [MeReportService, InitiativeService, BestPracticesService],
  controllers: [
    MeReportController,
    InitiativeController,
    BestPracticesController,
  ],
})
export class MeReportModule {}
