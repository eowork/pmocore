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
  CreatePermissionDto,
  PermissionListResponseDto,
  PermissionResponseDto,
  QueryPermissionDto,
  UpdatePermissionDto,
} from '../dto';
import { PermissionService } from '../services/permission.service';

// Admin and SuperAdmin only, every endpoint. RolesGuard lets is_superadmin users through.
@ApiTags('Permission')
@ApiBearerAuth('JWT-auth')
@Controller('permission')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('Admin', 'SuperAdmin')
@ApiForbiddenResponse({ description: 'Not an Admin or SuperAdmin' })
export class PermissionController {
  constructor(private readonly service: PermissionService) {}

  @Get()
  @ApiOperation({ summary: 'List permissions, each with its page and module' })
  @ApiOkResponse({ type: PermissionListResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid query parameters' })
  findAll(
    @Query() query: QueryPermissionDto,
  ): Promise<PaginatedResponse<PermissionResponseDto>> {
    return this.service.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one permission' })
  @ApiParam({ name: 'id', description: 'Permission id' })
  @ApiOkResponse({ type: PermissionResponseDto })
  @ApiNotFoundResponse({ description: 'Permission not found' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<PermissionResponseDto> {
    return this.service.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a permission' })
  @ApiCreatedResponse({ type: PermissionResponseDto })
  @ApiBadRequestResponse({
    description: 'Validation failed, or the page does not exist',
  })
  @ApiConflictResponse({
    description: 'The name is already used, by a live or a deleted permission',
  })
  create(
    @Body() dto: CreatePermissionDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<PermissionResponseDto> {
    return this.service.create(dto, user.sub);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Update a permission; only the fields sent change',
    description:
      'Send page_module_id: null to unlink the permission from its page.',
  })
  @ApiParam({ name: 'id', description: 'Permission id' })
  @ApiOkResponse({ type: PermissionResponseDto })
  @ApiBadRequestResponse({
    description:
      'Validation failed, the page does not exist, or a system permission is renamed',
  })
  @ApiNotFoundResponse({ description: 'Permission not found' })
  @ApiConflictResponse({ description: 'The new name is already used' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePermissionDto,
  ): Promise<PermissionResponseDto> {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Soft-delete a permission',
    description:
      'Roles holding it lose it immediately. System permissions are refused with 409.',
  })
  @ApiParam({ name: 'id', description: 'Permission id' })
  @ApiNoContentResponse({ description: 'Permission deleted' })
  @ApiNotFoundResponse({ description: 'Permission not found' })
  @ApiConflictResponse({ description: 'System permission' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<void> {
    return this.service.remove(id, user.sub);
  }
}
