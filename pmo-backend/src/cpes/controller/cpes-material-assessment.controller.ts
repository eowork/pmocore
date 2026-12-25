import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Controller } from '@nestjs/common';

@ApiTags('Cpes Material Assessments')
@ApiBearerAuth('JWT-auth')
@Controller('cpes/material/assessments')
export class CpesMaterialAssessmentController {}
