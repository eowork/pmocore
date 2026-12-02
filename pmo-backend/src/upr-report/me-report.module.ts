import { Module } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { MeReportController } from './controller/me-report.controller';
import { MeReportService } from './services/me-report.service';
import {
  UprBestPractices,
  UprChallengesOpportunities,
  UprFutureGoal,
  UprInitiative,
  UPRReport,
} from '../database/entities';

@Module({
  imports: [
    MikroOrmModule.forFeature([
      UPRReport,
      UprInitiative,
      UprBestPractices,
      UprChallengesOpportunities,
      UprFutureGoal,
    ]),
  ],
  providers: [MeReportService],
  controllers: [MeReportController],
})
export class MeReportModule {}
