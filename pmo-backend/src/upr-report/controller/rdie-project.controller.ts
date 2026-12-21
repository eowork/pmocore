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
import { RdieProjectService } from '../services/rdie-project.service';
import { CurrentUser, Roles, RolesGuard } from '../../auth';
import type { JwtPayload } from '../../common/interfaces';
import {
  CreateRdieProjectDto,
  RdieProjectResponseDto,
  MoveRdieProjectDto,
  QueryRdieProjectDto,
  ReorderRdieProjectsDto,
  UpdateRdieProjectDto,
} from '../dto';
import { PAGE, RequirePage } from '../../access-control/page-grant';

@ApiTags('M&E Annex A RDIE Projects')
@ApiBearerAuth('JWT-auth')
@RequirePage(PAGE.UPR)
@Controller('upr/rdie-projects')
// JwtAuthGuard is global (app.module); RolesGuard enforces @Roles on each route.
@UseGuards(RolesGuard)
export class RdieProjectController {
  constructor(private readonly service: RdieProjectService) {}

  @Get()
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'List the Annex A projects of a UPR report',
    description:
      'In print order: category, fiscal year, funding type, then sort_order. Optional category, fiscal_year and funding_type filters narrow it to one table.',
  })
  @ApiOkResponse({ type: [RdieProjectResponseDto] })
  @ApiBadRequestResponse({
    description: 'report_id missing or not a UUID, or an invalid filter',
  })
  @ApiForbiddenResponse({
    description:
      'Not the creator or preparer, not the approver of a SUBMITTED, UNDER_REVIEW or APPROVED report, and not an admin viewing an APPROVED report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  getRdieProjects(
    @Query() query: QueryRdieProjectDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findByReport(query, user);
  }

  @Get(':id')
  @Roles('Admin', 'Staff')
  @ApiOperation({ summary: 'Get specific UPR Annex A project' })
  @ApiParam({ name: 'id', description: 'Annex A project id' })
  @ApiOkResponse({ type: RdieProjectResponseDto })
  @ApiForbiddenResponse({
    description:
      'Not the creator or preparer, not the approver of a SUBMITTED, UNDER_REVIEW or APPROVED report, and not an admin viewing an APPROVED report',
  })
  @ApiNotFoundResponse({ description: 'Annex A project not found' })
  getRdieProject(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findOne(id, user);
  }

  @Post()
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'Add an Annex A project to a UPR report (report preparer only)',
  })
  @ApiCreatedResponse({ type: RdieProjectResponseDto })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  createRdieProject(
    @Body() dto: CreateRdieProjectDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.create(dto, user);
  }

  // Declared before PUT :id so "reorder" is not taken for a Annex A project id.
  @Put('reorder')
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'Reorder one Annex A table of a UPR report (report preparer only)',
    description:
      'The table is chosen by report_id, category, fiscal_year and funding_type. ids is its full list in the new order; each position becomes its sort_order.',
  })
  @ApiOkResponse({ type: [RdieProjectResponseDto] })
  @ApiBadRequestResponse({
    description: 'ids does not list every project of that table exactly once',
  })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  reorderRdieProjects(
    @Body() dto: ReorderRdieProjectsDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.reorder(dto, user);
  }

  @Patch(':id/move')
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary:
      'Move a UPR Annex A project to a position within its table (report preparer only)',
  })
  @ApiParam({ name: 'id', description: 'Annex A project id' })
  @ApiOkResponse({
    type: [RdieProjectResponseDto],
    description: "The project's table in its new order",
  })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Annex A project not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  moveRdieProject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MoveRdieProjectDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.move(id, dto, user);
  }

  @Put(':id')
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'Update a UPR Annex A project (report preparer only)',
  })
  @ApiParam({ name: 'id', description: 'Annex A project id' })
  @ApiOkResponse({ type: RdieProjectResponseDto })
  @ApiBadRequestResponse({
    description:
      'No fields provided, a required field sent as null, or target_completion before date_started',
  })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Annex A project not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  updateRdieProject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRdieProjectDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.update(id, dto, user);
  }

  @Delete(':id')
  @Roles('Admin', 'Staff')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Soft-delete a UPR Annex A project (report preparer only)',
  })
  @ApiParam({ name: 'id', description: 'Annex A project id' })
  @ApiNoContentResponse({ description: 'Annex A project deleted' })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Annex A project not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  removeRdieProject(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<void> {
    return this.service.remove(id, user);
  }
}
