import { Module } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import {
  CorrectiveActionRequest,
  CorrectiveActionRequestItem,
  CpesEvaluation,
  CpesMaterialAssessment,
  CpesWorkmanshipAssessment, MaterialIndicator,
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
import { CorrectiveActionRequestController } from './controller/corrective-action-request.controller';
import { CorrectiveActionRequestItemController } from './controller/corrective-action-request-item.controller';
import { CpesEvaluationController } from './controller/cpes-evaluation.controller';
import { CpesMaterialAssessmentController } from './controller/cpes-material-assessment.controller';
import { CpesWorkmanshipAssessmentController } from './controller/cpes-workmanship-assessment.controller';
import { WorkmanshipFieldController } from './controller/workmanship-field.controller';
import { WorkmanshipMaterialRequirementController } from './controller/workmanship-material-requirement.controller';
import { MaterialIndicatorService } from './services/material-indicator.service';
import { MaterialIndicatorController } from './controller/material-indicator.controller';

@Module({
  imports: [
    MikroOrmModule.forFeature([
      WorkmanshipField,
      MaterialIndicator,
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
    MaterialIndicatorService,
    WorkmanshipFieldService,
    WorkmanshipMaterialRequirementService,
  ],
  controllers: [
    CorrectiveActionRequestController,
    CorrectiveActionRequestItemController,
    CpesEvaluationController,
    CpesMaterialAssessmentController,
    CpesWorkmanshipAssessmentController,
    MaterialIndicatorController,
    WorkmanshipFieldController,
    WorkmanshipMaterialRequirementController,
  ],
})
export class CpesModule {}
