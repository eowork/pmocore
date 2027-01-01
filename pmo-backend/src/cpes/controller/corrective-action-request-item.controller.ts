import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Controller } from '@nestjs/common';

@ApiTags('Corrective Action Request Items')
@ApiBearerAuth('JWT-auth')
@Controller('cpes/corrective-action-request-items')
export class CorrectiveActionRequestItemController {}
