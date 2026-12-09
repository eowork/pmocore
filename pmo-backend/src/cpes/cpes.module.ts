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
  providers: [],
  controllers: [],
})
export class CpesModule {}
