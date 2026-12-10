import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Controller } from '@nestjs/common';

@ApiTags('Cpes Evaluations')
@ApiBearerAuth('JWT-auth')
@Controller('cpes/evaluations')
export class CpesEvaluationController {}
