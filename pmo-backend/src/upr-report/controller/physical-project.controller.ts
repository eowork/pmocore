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
  Put,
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
import { PhysicalProjectService } from '../services/physical-project.service';
import { CurrentUser, Roles, RolesGuard } from '../../auth';
import type { JwtPayload } from '../../common/interfaces';
import {
  CreatePhysicalProjectDto,
  PhysicalProjectResponseDto,
  MovePhysicalProjectDto,
  QueryPhysicalProjectDto,
  ReorderPhysicalProjectsDto,
  UpdatePhysicalProjectDto,
} from '../dto';
import { PAGE, RequirePage } from '../../access-control/page-grant';

@ApiTags('M&E Annex B and C Physical Projects')
@ApiBearerAuth('JWT-auth')
@RequirePage(PAGE.UPR)
@Controller('upr/physical-projects')
// JwtAuthGuard is global (app.module); RolesGuard enforces @Roles on each route.
@UseGuards(RolesGuard)
export class PhysicalProjectController {
  constructor(private readonly service: PhysicalProjectService) {}

  @Get()
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'List the Annex B/C projects of a UPR report',
    description:
      'In print order: annex, fiscal year, funding type, then sort_order. Optional annex, fiscal_year and funding_type filters narrow it to one table.',
  })
  @ApiOkResponse({ type: [PhysicalProjectResponseDto] })
  @ApiBadRequestResponse({
    description: 'report_id missing or not a UUID, or an invalid filter',
  })
  @ApiForbiddenResponse({
    description:
      'Not the creator or preparer, not the approver of a SUBMITTED, UNDER_REVIEW or APPROVED report, and not an admin viewing an APPROVED report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  getPhysicalProjects(
    @Query() query: QueryPhysicalProjectDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findByReport(query, user);
  }

  @Get(':id')
  @Roles('Admin', 'Staff')
  @ApiOperation({ summary: 'Get specific UPR Annex B/C project' })
  @ApiParam({ name: 'id', description: 'Annex B/C project id' })
  @ApiOkResponse({ type: PhysicalProjectResponseDto })
  @ApiForbiddenResponse({
    description:
      'Not the creator or preparer, not the approver of a SUBMITTED, UNDER_REVIEW or APPROVED report, and not an admin viewing an APPROVED report',
  })
  @ApiNotFoundResponse({ description: 'Annex B/C project not found' })
  getPhysicalProject(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findOne(id, user);
  }

  @Post()
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'Add an Annex B/C project to a UPR report (report preparer only)',
  })
  @ApiCreatedResponse({ type: PhysicalProjectResponseDto })
  @ApiBadRequestResponse({
    description:
      'Invalid field, a field not allowed for the annex, a completion date before date_started, or a linked project that does not exist',
  })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  createPhysicalProject(
    @Body() dto: CreatePhysicalProjectDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.create(dto, user);
  }

  // Declared before PUT :id so "reorder" is not taken for a Annex B/C project id.
  @Put('reorder')
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary:
      'Reorder one Annex B or C table of a UPR report (report preparer only)',
    description:
      'The table is chosen by report_id, annex, fiscal_year and funding_type (required for INFRASTRUCTURE, omitted for REPAIR). ids is its full list in the new order; each position becomes its sort_order.',
  })
  @ApiOkResponse({ type: [PhysicalProjectResponseDto] })
  @ApiBadRequestResponse({
    description: 'ids does not list every project of that table exactly once',
  })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  reorderPhysicalProjects(
    @Body() dto: ReorderPhysicalProjectsDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.reorder(dto, user);
  }

  @Patch(':id/move')
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary:
      'Move a UPR Annex B/C project to a position within its table (report preparer only)',
  })
  @ApiParam({ name: 'id', description: 'Annex B/C project id' })
  @ApiOkResponse({
    type: [PhysicalProjectResponseDto],
    description: "The project's table in its new order",
  })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Annex B/C project not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  movePhysicalProject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MovePhysicalProjectDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.move(id, dto, user);
  }

  @Put(':id')
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'Update a UPR Annex B/C project (report preparer only)',
  })
  @ApiParam({ name: 'id', description: 'Annex B/C project id' })
  @ApiOkResponse({ type: PhysicalProjectResponseDto })
  @ApiBadRequestResponse({
    description:
      'No fields provided, a required field sent as null, a field not allowed for the annex, a completion date before date_started, or a linked project that does not exist',
  })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Annex B/C project not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  updatePhysicalProject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePhysicalProjectDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.update(id, dto, user);
  }

  @Delete(':id')
  @Roles('Admin', 'Staff')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Soft-delete a UPR Annex B/C project (report preparer only)',
  })
  @ApiParam({ name: 'id', description: 'Annex B/C project id' })
  @ApiNoContentResponse({ description: 'Annex B/C project deleted' })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Annex B/C project not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  removePhysicalProject(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<void> {
    return this.service.remove(id, user);
  }
}
