import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Controller } from '@nestjs/common';

@ApiTags('Corrective Action Requests')
@ApiBearerAuth('JWT-auth')
@Controller('cpes/corrective-action-requests')
export class CorrectiveActionRequestController {}
