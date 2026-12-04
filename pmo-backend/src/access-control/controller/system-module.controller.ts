import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Controller } from '@nestjs/common';

@ApiTags('System Module')
@ApiBearerAuth('JWT-auth')
@Controller('system-module/')
export class SystemModuleController {}
