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
import { FutureGoalService } from '../services/future-goal.service';
import { CurrentUser, Roles, RolesGuard } from '../../auth';
import type { JwtPayload } from '../../common/interfaces';
import {
  CreateFutureGoalDto,
  FutureGoalResponseDto,
  MoveFutureGoalDto,
  QueryFutureGoalDto,
  ReorderFutureGoalsDto,
  UpdateFutureGoalDto,
} from '../dto';
import { PAGE, RequirePage } from '../../access-control/page-grant';

@ApiTags('M&E Future Goals')
@ApiBearerAuth('JWT-auth')
@RequirePage(PAGE.UPR)
@Controller('upr/future-goals')
// JwtAuthGuard is global (app.module); RolesGuard enforces @Roles on each route.
@UseGuards(RolesGuard)
export class FutureGoalController {
  constructor(private readonly service: FutureGoalService) {}

  @Get()
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'List the future goals of a UPR report',
    description: 'Ordered by sort_order, the order they appear on the form',
  })
  @ApiOkResponse({ type: [FutureGoalResponseDto] })
  @ApiBadRequestResponse({ description: 'report_id missing or not a UUID' })
  @ApiForbiddenResponse({
    description:
      'Not the creator or preparer, not the approver of a SUBMITTED, UNDER_REVIEW or APPROVED report, and not an admin viewing an APPROVED report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  getFutureGoals(
    @Query() query: QueryFutureGoalDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findByReport(query, user);
  }

  @Get(':id')
  @Roles('Admin', 'Staff')
  @ApiOperation({ summary: 'Get specific UPR future goal' })
  @ApiParam({ name: 'id', description: 'UPR future goal id' })
  @ApiOkResponse({ type: FutureGoalResponseDto })
  @ApiForbiddenResponse({
    description:
      'Not the creator or preparer, not the approver of a SUBMITTED, UNDER_REVIEW or APPROVED report, and not an admin viewing an APPROVED report',
  })
  @ApiNotFoundResponse({ description: 'Future goal not found' })
  getFutureGoal(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findOne(id, user);
  }

  @Post()
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'Add a future goal to a UPR report (report preparer only)',
  })
  @ApiCreatedResponse({ type: FutureGoalResponseDto })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  createFutureGoal(
    @Body() dto: CreateFutureGoalDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.create(dto, user);
  }

  // Declared before PUT :id so "reorder" is not taken for a future goal id.
  @Put('reorder')
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'Reorder all future goals of a UPR report (report preparer only)',
    description:
      'ids is the full list in the new order; each position becomes its sort_order.',
  })
  @ApiOkResponse({ type: [FutureGoalResponseDto] })
  @ApiBadRequestResponse({
    description:
      'ids does not list every future goal of the report exactly once',
  })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  reorderFutureGoals(
    @Body() dto: ReorderFutureGoalsDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.reorder(dto, user);
  }

  @Patch(':id/move')
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'Move a UPR future goal to a position (report preparer only)',
  })
  @ApiParam({ name: 'id', description: 'UPR future goal id' })
  @ApiOkResponse({
    type: [FutureGoalResponseDto],
    description: "The report's future goals in their new order",
  })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Future goal not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  moveFutureGoal(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MoveFutureGoalDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.move(id, dto, user);
  }

  @Put(':id')
  @Roles('Admin', 'Staff')
  @ApiOperation({ summary: 'Update a UPR future goal (report preparer only)' })
  @ApiParam({ name: 'id', description: 'UPR future goal id' })
  @ApiOkResponse({ type: FutureGoalResponseDto })
  @ApiBadRequestResponse({
    description: 'No fields provided, or a required field sent as null',
  })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Future goal not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  updateFutureGoal(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateFutureGoalDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.update(id, dto, user);
  }

  @Delete(':id')
  @Roles('Admin', 'Staff')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Soft-delete a UPR future goal (report preparer only)',
  })
  @ApiParam({ name: 'id', description: 'UPR future goal id' })
  @ApiNoContentResponse({ description: 'Future goal deleted' })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Future goal not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  removeFutureGoal(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<void> {
    return this.service.remove(id, user);
  }
}
