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
import { CatchUpPlanService } from '../services/catch-up-plan.service';
import { CurrentUser, Roles, RolesGuard } from '../../auth';
import type { JwtPayload } from '../../common/interfaces';
import {
  CreateCatchUpPlanDto,
  CatchUpPlanGroupDto,
  CatchUpPlanListResponseDto,
  CatchUpPlanResponseDto,
  MoveCatchUpPlanDto,
  QueryCatchUpPlanDto,
  ReorderCatchUpPlansDto,
  UpdateCatchUpPlanDto,
} from '../dto';
import { PAGE, RequirePage } from '../../access-control/page-grant';

@ApiTags('M&E Annex D.5 Catch-up Plans')
@ApiBearerAuth('JWT-auth')
@RequirePage(PAGE.UPR)
@Controller('upr/catch-up-plans')
// JwtAuthGuard is global (app.module); RolesGuard enforces @Roles on each route.
@UseGuards(RolesGuard)
export class CatchUpPlanController {
  constructor(private readonly service: CatchUpPlanService) {}

  @Get()
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'List the D.5 catch-up plan rows of a UPR report',
    description:
      'Grouped CURRENT then CONTINUING, rows in sort_order. Each row carries PS/MOOE/CO and a computed TOTAL for appropriations, allotment and unreleased.',
  })
  @ApiOkResponse({ type: CatchUpPlanListResponseDto })
  @ApiBadRequestResponse({
    description: 'report_id missing or not a UUID',
  })
  @ApiForbiddenResponse({
    description:
      'Not the creator or preparer, not the approver of a SUBMITTED, UNDER_REVIEW or APPROVED report, and not an admin viewing an APPROVED report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  getCatchUpPlans(
    @Query() query: QueryCatchUpPlanDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findByReport(query, user);
  }

  @Get(':id')
  @Roles('Admin', 'Staff')
  @ApiOperation({ summary: 'Get one D.5 catch-up plan row' })
  @ApiParam({ name: 'id', description: 'Catch-up plan row id' })
  @ApiOkResponse({ type: CatchUpPlanResponseDto })
  @ApiForbiddenResponse({
    description:
      'Not the creator or preparer, not the approver of a SUBMITTED, UNDER_REVIEW or APPROVED report, and not an admin viewing an APPROVED report',
  })
  @ApiNotFoundResponse({ description: 'Row not found' })
  getCatchUpPlan(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findOne(id, user);
  }

  @Post()
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary:
      'Add a D.5 catch-up plan row to a UPR report (report preparer only)',
  })
  @ApiCreatedResponse({ type: CatchUpPlanResponseDto })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  createCatchUpPlan(
    @Body() dto: CreateCatchUpPlanDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.create(dto, user);
  }

  // Declared before PUT :id so "reorder" is not taken for a Catch-up plan row id.
  @Put('reorder')
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary:
      'Reorder one D.5 appropriation group of a UPR report (report preparer only)',
    description:
      'The group is chosen by report_id and appropriation_type. ids is its full list in the new order; each position becomes its sort_order.',
  })
  @ApiOkResponse({ type: CatchUpPlanGroupDto })
  @ApiBadRequestResponse({
    description: 'ids does not list every row of that group exactly once',
  })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  reorderCatchUpPlans(
    @Body() dto: ReorderCatchUpPlansDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.reorder(dto, user);
  }

  @Patch(':id/move')
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary:
      'Move a D.5 row to a position within its group (report preparer only)',
  })
  @ApiParam({ name: 'id', description: 'Catch-up plan row id' })
  @ApiOkResponse({
    type: CatchUpPlanGroupDto,
    description: "The row's group in its new order",
  })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Row not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  moveCatchUpPlan(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MoveCatchUpPlanDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.move(id, dto, user);
  }

  @Put(':id')
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'Update a D.5 catch-up plan row (report preparer only)',
  })
  @ApiParam({ name: 'id', description: 'Catch-up plan row id' })
  @ApiOkResponse({ type: CatchUpPlanResponseDto })
  @ApiBadRequestResponse({
    description:
      'No fields provided, or appropriation_type, fiscal_year or sort_order sent as null',
  })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Row not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  updateCatchUpPlan(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCatchUpPlanDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.update(id, dto, user);
  }

  @Delete(':id')
  @Roles('Admin', 'Staff')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Soft-delete a D.5 catch-up plan row (report preparer only)',
  })
  @ApiParam({ name: 'id', description: 'Catch-up plan row id' })
  @ApiNoContentResponse({ description: 'Row deleted' })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Row not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  removeCatchUpPlan(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<void> {
    return this.service.remove(id, user);
  }
}
