import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Controller } from '@nestjs/common';

@ApiTags('User Page Assignment')
@ApiBearerAuth('JWT-auth')
@Controller('user/page-assignment/')
export class UserPageAssignmentController {}
