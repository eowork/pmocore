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
import { JwtAuthGuard, Roles, RolesGuard } from '../../auth';
import type { PaginatedResponse } from '../../common/dto';
import {
  CreateSystemModuleDto,
  QuerySystemModuleDto,
  SystemModuleListResponseDto,
  SystemModuleResponseDto,
  UpdateSystemModuleDto,
} from '../dto';
import { SystemModuleService } from '../services/system-module.service';

// Reads are open to every signed-in role (the modules drive navigation and assignment
// screens); changes are SuperAdmin only. RolesGuard lets is_superadmin users through.
@ApiTags('System Module')
@ApiBearerAuth('JWT-auth')
@Controller('system-module')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SystemModuleController {
  constructor(private readonly service: SystemModuleService) {}

  @Get()
  @Roles('Admin', 'Staff', 'SuperAdmin')
  @ApiOperation({ summary: 'List system modules' })
  @ApiOkResponse({ type: SystemModuleListResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid query parameters' })
  findAll(
    @Query() query: QuerySystemModuleDto,
  ): Promise<PaginatedResponse<SystemModuleResponseDto>> {
    return this.service.findAll(query);
  }

  @Get(':id')
  @Roles('Admin', 'Staff', 'SuperAdmin')
  @ApiOperation({ summary: 'Get one system module' })
  @ApiParam({ name: 'id', description: 'System module id' })
  @ApiOkResponse({ type: SystemModuleResponseDto })
  @ApiNotFoundResponse({ description: 'System module not found' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<SystemModuleResponseDto> {
    return this.service.findOne(id);
  }

  @Post()
  @Roles('SuperAdmin')
  @ApiOperation({ summary: 'Create a system module (SuperAdmin)' })
  @ApiCreatedResponse({ type: SystemModuleResponseDto })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  @ApiForbiddenResponse({ description: 'Not a SuperAdmin' })
  @ApiConflictResponse({ description: 'The code is already used' })
  create(@Body() dto: CreateSystemModuleDto): Promise<SystemModuleResponseDto> {
    return this.service.create(dto);
  }

  @Patch(':id')
  @Roles('SuperAdmin')
  @ApiOperation({
    summary: 'Update a system module; only the fields sent change (SuperAdmin)',
  })
  @ApiParam({ name: 'id', description: 'System module id' })
  @ApiOkResponse({ type: SystemModuleResponseDto })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  @ApiForbiddenResponse({ description: 'Not a SuperAdmin' })
  @ApiNotFoundResponse({ description: 'System module not found' })
  @ApiConflictResponse({ description: 'The new code is already used' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSystemModuleDto,
  ): Promise<SystemModuleResponseDto> {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @Roles('SuperAdmin')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete an unused system module (SuperAdmin)',
    description:
      'Refused with 409 if the module has pages or user assignments, which the database would delete with it. Deactivate it with PATCH { "is_active": false } instead.',
  })
  @ApiParam({ name: 'id', description: 'System module id' })
  @ApiNoContentResponse({ description: 'System module deleted' })
  @ApiForbiddenResponse({ description: 'Not a SuperAdmin' })
  @ApiNotFoundResponse({ description: 'System module not found' })
  @ApiConflictResponse({
    description: 'The module still has pages or user assignments',
  })
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.service.remove(id);
  }
}
