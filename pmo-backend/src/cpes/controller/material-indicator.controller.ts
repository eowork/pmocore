import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Controller } from '@nestjs/common';

@ApiTags('Material Indicators')
@ApiBearerAuth('JWT-auth')
@Controller('cpes/material-indicators')
export class MaterialIndicatorController {}
