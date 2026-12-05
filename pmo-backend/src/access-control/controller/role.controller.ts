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
  CreateRoleDto,
  QueryRoleDto,
  RoleListResponseDto,
  RoleResponseDto,
  UpdateRoleDto,
} from '../dto';
import { RoleService } from '../services/role.service';

// Admin and SuperAdmin only, every endpoint. RolesGuard lets is_superadmin users through.
@ApiTags('Role')
@ApiBearerAuth('JWT-auth')
@Controller('role')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('Admin', 'SuperAdmin')
@ApiForbiddenResponse({ description: 'Not an Admin or SuperAdmin' })
export class RoleController {
  constructor(private readonly service: RoleService) {}

  @Get()
  @ApiOperation({
    summary: 'List roles, each with its permissions and user count',
  })
  @ApiOkResponse({ type: RoleListResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid query parameters' })
  findAll(
    @Query() query: QueryRoleDto,
  ): Promise<PaginatedResponse<RoleResponseDto>> {
    return this.service.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one role' })
  @ApiParam({ name: 'id', description: 'Role id' })
  @ApiOkResponse({ type: RoleResponseDto })
  @ApiNotFoundResponse({ description: 'Role not found' })
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<RoleResponseDto> {
    return this.service.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a role, optionally with its permissions' })
  @ApiCreatedResponse({ type: RoleResponseDto })
  @ApiBadRequestResponse({
    description: 'Validation failed, or a permission does not exist',
  })
  @ApiConflictResponse({
    description:
      'The name is already used (ignoring case), by a live or a deleted role',
  })
  create(
    @Body() dto: CreateRoleDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<RoleResponseDto> {
    return this.service.create(dto, user.sub);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Update a role; only the fields sent change',
    description:
      'permission_ids replaces the whole set of permissions; send [] to remove all.',
  })
  @ApiParam({ name: 'id', description: 'Role id' })
  @ApiOkResponse({ type: RoleResponseDto })
  @ApiBadRequestResponse({
    description:
      'Validation failed, a permission does not exist, or a built-in role is renamed',
  })
  @ApiNotFoundResponse({ description: 'Role not found' })
  @ApiConflictResponse({ description: 'The new name is already used' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRoleDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<RoleResponseDto> {
    return this.service.update(id, dto, user.sub);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Soft-delete a role',
    description:
      'Refused with 409 for built-in or system roles and for roles users still hold.',
  })
  @ApiParam({ name: 'id', description: 'Role id' })
  @ApiNoContentResponse({ description: 'Role deleted' })
  @ApiNotFoundResponse({ description: 'Role not found' })
  @ApiConflictResponse({
    description: 'Built-in or system role, or users still hold it',
  })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<void> {
    return this.service.remove(id, user.sub);
  }
}
