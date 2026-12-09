import { Module } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import {
  CorrectiveActionRequest,
  CorrectiveActionRequestItem,
  CpesEvaluation,
  CpesMaterialAssessment,
  CpesWorkmanshipAssessment,
  WorkmanshipField,
  WorkmanshipMaterialRequirement,
} from '../database/entities';
import { CorrectiveActionRequestItemService } from './services/corrective-action-request-item.service';
import { CorrectiveActionRequestService } from './services/corrective-action-request.service';
import { CpesEvaluationService } from './services/cpes-evaluation.service';
import { CpesMaterialAssessmentService } from './services/cpes-material-assessment.service';
import { CpesWorkmanshipAssessmentService } from './services/cpes-workmanship-assessment.service';
import { WorkmanshipFieldService } from './services/workmanship-field.service';
import { WorkmanshipMaterialRequirementService } from './services/workmanship-material-requirement.service';

@Module({
  imports: [
    MikroOrmModule.forFeature([
      WorkmanshipField,
      CpesWorkmanshipAssessment,
      CpesMaterialAssessment,
      CpesEvaluation,
      CorrectiveActionRequest,
      CorrectiveActionRequestItem,
      WorkmanshipMaterialRequirement,
    ]),
  ],
  providers: [
    CorrectiveActionRequestItemService,
    CorrectiveActionRequestService,
    CpesEvaluationService,
    CpesMaterialAssessmentService,
    CpesWorkmanshipAssessmentService,
    WorkmanshipFieldService,
    WorkmanshipMaterialRequirementService,
  ],
  controllers: [],
})
export class CpesModule {}
