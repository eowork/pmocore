import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Controller } from '@nestjs/common';

@ApiTags('Workmanship Fields')
@ApiBearerAuth('JWT-auth')
@Controller('cpes/workmanship-fields')
export class WorkmanshipFieldController {}
