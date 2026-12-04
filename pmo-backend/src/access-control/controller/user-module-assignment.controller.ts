import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Controller } from '@nestjs/common';

@ApiTags('User Module Assignment')
@ApiBearerAuth('JWT-auth')
@Controller('user-module-assignment/')
export class UserModuleAssignmentController {}
