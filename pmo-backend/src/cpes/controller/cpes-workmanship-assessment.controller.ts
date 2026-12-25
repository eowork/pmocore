import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Controller } from '@nestjs/common';

@ApiTags('Cpes Workmanship Assessments')
@ApiBearerAuth('JWT-auth')
@Controller('cpes/workmanship/assessments')
export class CpesWorkmanshipAssessmentController {}
