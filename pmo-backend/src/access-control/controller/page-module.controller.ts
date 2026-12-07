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
  CreatePageModuleDto,
  PageModuleListResponseDto,
  PageModuleResponseDto,
  QueryPageModuleDto,
  UpdatePageModuleDto,
} from '../dto';
import { PageModuleService } from '../services/page-module.service';

// Same access as system modules: reads for every signed-in role (pages drive navigation and
// the assignment screens), changes for SuperAdmin only. RolesGuard lets is_superadmin through.
@ApiTags('Page Module')
@ApiBearerAuth('JWT-auth')
@Controller('page-module')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PageModuleController {
  constructor(private readonly service: PageModuleService) {}

  @Get()
  @Roles('Admin', 'Staff', 'SuperAdmin')
  @ApiOperation({ summary: 'List page modules, each with its system module' })
  @ApiOkResponse({ type: PageModuleListResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid query parameters' })
  findAll(
    @Query() query: QueryPageModuleDto,
  ): Promise<PaginatedResponse<PageModuleResponseDto>> {
    return this.service.findAll(query);
  }

  @Get(':id')
  @Roles('Admin', 'Staff', 'SuperAdmin')
  @ApiOperation({ summary: 'Get one page module' })
  @ApiParam({ name: 'id', description: 'Page module id' })
  @ApiOkResponse({ type: PageModuleResponseDto })
  @ApiNotFoundResponse({ description: 'Page module not found' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<PageModuleResponseDto> {
    return this.service.findOne(id);
  }

  @Post()
  @Roles('SuperAdmin')
  @ApiOperation({ summary: 'Create a page module (SuperAdmin)' })
  @ApiCreatedResponse({ type: PageModuleResponseDto })
  @ApiBadRequestResponse({
    description: 'Validation failed, or the system module does not exist',
  })
  @ApiForbiddenResponse({ description: 'Not a SuperAdmin' })
  @ApiConflictResponse({ description: 'The code is already used' })
  create(@Body() dto: CreatePageModuleDto): Promise<PageModuleResponseDto> {
    return this.service.create(dto);
  }

  @Patch(':id')
  @Roles('SuperAdmin')
  @ApiOperation({
    summary: 'Update a page module; only the fields sent change (SuperAdmin)',
  })
  @ApiParam({ name: 'id', description: 'Page module id' })
  @ApiOkResponse({ type: PageModuleResponseDto })
  @ApiBadRequestResponse({
    description: 'Validation failed, or the new system module does not exist',
  })
  @ApiForbiddenResponse({ description: 'Not a SuperAdmin' })
  @ApiNotFoundResponse({ description: 'Page module not found' })
  @ApiConflictResponse({
    description:
      'The new code is already used, or the page is moved to another module while users are granted it',
  })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePageModuleDto,
  ): Promise<PageModuleResponseDto> {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @Roles('SuperAdmin')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete an unused page module (SuperAdmin)',
    description:
      'Refused with 409 if users are granted the page or permissions are linked to it. Deactivate it with PATCH { "is_active": false } instead.',
  })
  @ApiParam({ name: 'id', description: 'Page module id' })
  @ApiNoContentResponse({ description: 'Page module deleted' })
  @ApiForbiddenResponse({ description: 'Not a SuperAdmin' })
  @ApiNotFoundResponse({ description: 'Page module not found' })
  @ApiConflictResponse({
    description: 'The page still has user grants or permissions',
  })
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.service.remove(id);
  }
}
