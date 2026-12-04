import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Controller } from '@nestjs/common';

@ApiTags('Page Module')
@ApiBearerAuth('JWT-auth')
@Controller('page-module/')
export class PageModuleController {}
