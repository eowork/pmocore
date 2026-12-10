import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Controller } from '@nestjs/common';

@ApiTags('Workmanship Material Requirements')
@ApiBearerAuth('JWT-auth')
@Controller('cpes/workmanship/material-requirements')
export class WorkmanshipMaterialRequirementController {}
