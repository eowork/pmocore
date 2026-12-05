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
  CreateRolePermissionDto,
  QueryRolePermissionDto,
  RolePermissionListResponseDto,
  RolePermissionResponseDto,
  UpdateRolePermissionDto,
} from '../dto';
import { RolePermissionService } from '../services/role-permission.service';

// Admin and SuperAdmin only, every endpoint. RolesGuard lets is_superadmin users through.
// A link is addressed by its key: /role-permission/:roleId/:permissionId.
@ApiTags('Role Permission')
@ApiBearerAuth('JWT-auth')
@Controller('role-permission')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('Admin', 'SuperAdmin')
@ApiForbiddenResponse({ description: 'Not an Admin or SuperAdmin' })
export class RolePermissionController {
  constructor(private readonly service: RolePermissionService) {}

  @Get()
  @ApiOperation({ summary: 'List role-permission links' })
  @ApiOkResponse({ type: RolePermissionListResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid query parameters' })
  findAll(
    @Query() query: QueryRolePermissionDto,
  ): Promise<PaginatedResponse<RolePermissionResponseDto>> {
    return this.service.findAll(query);
  }

  @Get(':roleId/:permissionId')
  @ApiOperation({ summary: 'Get one role-permission link' })
  @ApiParam({ name: 'roleId', description: 'Role id' })
  @ApiParam({ name: 'permissionId', description: 'Permission id' })
  @ApiOkResponse({ type: RolePermissionResponseDto })
  @ApiNotFoundResponse({ description: 'The role does not have the permission' })
  findOne(
    @Param('roleId', ParseUUIDPipe) roleId: string,
    @Param('permissionId', ParseUUIDPipe) permissionId: string,
  ): Promise<RolePermissionResponseDto> {
    return this.service.findOne(roleId, permissionId);
  }

  @Post()
  @ApiOperation({ summary: 'Give a permission to a role' })
  @ApiCreatedResponse({ type: RolePermissionResponseDto })
  @ApiBadRequestResponse({
    description: 'Validation failed, or the role or permission does not exist',
  })
  @ApiConflictResponse({ description: 'The role already has the permission' })
  create(
    @Body() dto: CreateRolePermissionDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<RolePermissionResponseDto> {
    return this.service.create(dto, user.sub);
  }

  @Patch(':roleId/:permissionId')
  @ApiOperation({
    summary: "Swap the role's permission for another one",
  })
  @ApiParam({ name: 'roleId', description: 'Role id' })
  @ApiParam({ name: 'permissionId', description: 'Current permission id' })
  @ApiOkResponse({ type: RolePermissionResponseDto })
  @ApiBadRequestResponse({
    description: 'Validation failed, or the new permission does not exist',
  })
  @ApiNotFoundResponse({ description: 'The role does not have the permission' })
  @ApiConflictResponse({
    description: 'The role already has the new permission',
  })
  update(
    @Param('roleId', ParseUUIDPipe) roleId: string,
    @Param('permissionId', ParseUUIDPipe) permissionId: string,
    @Body() dto: UpdateRolePermissionDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<RolePermissionResponseDto> {
    return this.service.update(roleId, permissionId, dto, user.sub);
  }

  @Delete(':roleId/:permissionId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Take a permission away from a role' })
  @ApiParam({ name: 'roleId', description: 'Role id' })
  @ApiParam({ name: 'permissionId', description: 'Permission id' })
  @ApiNoContentResponse({ description: 'Link deleted' })
  @ApiNotFoundResponse({ description: 'The role does not have the permission' })
  remove(
    @Param('roleId', ParseUUIDPipe) roleId: string,
    @Param('permissionId', ParseUUIDPipe) permissionId: string,
  ): Promise<void> {
    return this.service.remove(roleId, permissionId);
  }
}
