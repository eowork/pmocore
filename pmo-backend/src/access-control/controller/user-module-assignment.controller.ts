import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser, JwtAuthGuard, Roles, RolesGuard } from '../../auth';
import type { PaginatedResponse } from '../../common/dto';
import type { JwtPayload } from '../../common/interfaces';
import {
  CreateUserModuleAssignmentDto,
  QueryUserModuleAssignmentDto,
  UpdateUserModuleAssignmentDto,
  UserModuleAssignmentListResponseDto,
  UserModuleAssignmentResponseDto,
} from '../dto';
import { UserModuleAssignmentService } from '../services/user-module-assignment.service';

// Admin and SuperAdmin only, like the existing /users/:id/modules endpoints. RolesGuard lets
// is_superadmin users through.
@ApiTags('User Module Assignment')
@ApiBearerAuth('JWT-auth')
@Controller('user-module-assignment')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('Admin', 'SuperAdmin')
@ApiForbiddenResponse({ description: 'Not an Admin or SuperAdmin' })
export class UserModuleAssignmentController {
  constructor(private readonly service: UserModuleAssignmentService) {}

  @Get()
  @ApiOperation({
    summary: 'List user module assignments, each with its user and module',
  })
  @ApiOkResponse({ type: UserModuleAssignmentListResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid query parameters' })
  findAll(
    @Query() query: QueryUserModuleAssignmentDto,
  ): Promise<PaginatedResponse<UserModuleAssignmentResponseDto>> {
    return this.service.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one user module assignment' })
  @ApiParam({ name: 'id', description: 'Assignment id' })
  @ApiOkResponse({ type: UserModuleAssignmentResponseDto })
  @ApiNotFoundResponse({ description: 'Assignment not found' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<UserModuleAssignmentResponseDto> {
    return this.service.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Assign a system module to a user' })
  @ApiCreatedResponse({ type: UserModuleAssignmentResponseDto })
  @ApiBadRequestResponse({
    description:
      'Validation failed, the user is missing or inactive, or the module is missing or inactive',
  })
  @ApiConflictResponse({ description: 'The user already has the module' })
  create(
    @Body() dto: CreateUserModuleAssignmentDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<UserModuleAssignmentResponseDto> {
    return this.service.create(dto, user.sub);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Move an assignment to another system module' })
  @ApiParam({ name: 'id', description: 'Assignment id' })
  @ApiOkResponse({ type: UserModuleAssignmentResponseDto })
  @ApiBadRequestResponse({
    description: 'Validation failed, or the module is missing or inactive',
  })
  @ApiNotFoundResponse({ description: 'Assignment not found' })
  @ApiConflictResponse({
    description:
      'The user already has the new module, or the assignment still has page grants',
  })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserModuleAssignmentDto,
  ): Promise<UserModuleAssignmentResponseDto> {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Revoke a module from a user',
    description: "Also deletes the user's page grants under it.",
  })
  @ApiParam({ name: 'id', description: 'Assignment id' })
  @ApiNoContentResponse({ description: 'Assignment deleted' })
  @ApiNotFoundResponse({ description: 'Assignment not found' })
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.service.remove(id);
  }
}
