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
import { FundUtilizationService } from '../services/fund-utilization.service';
import { CurrentUser, Roles, RolesGuard } from '../../auth';
import type { JwtPayload } from '../../common/interfaces';
import {
  CreateFundUtilizationDto,
  FundUtilizationListResponseDto,
  FundUtilizationResponseDto,
  FundUtilizationSectionDto,
  MoveFundUtilizationDto,
  QueryFundUtilizationDto,
  ReorderFundUtilizationsDto,
  UpdateFundUtilizationDto,
} from '../dto';
import { PAGE, RequirePage } from '../../access-control/page-grant';

@ApiTags('M&E Annex D.2-D.6 Fund Utilizations')
@ApiBearerAuth('JWT-auth')
@RequirePage(PAGE.UPR)
@Controller('upr/fund-utilizations')
// JwtAuthGuard is global (app.module); RolesGuard enforces @Roles on each route.
@UseGuards(RolesGuard)
export class FundUtilizationController {
  constructor(private readonly service: FundUtilizationService) {}

  @Get()
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary:
      'List the D.2, D.3, D.4 and D.6 fund utilization tables of a UPR report',
    description:
      'Grouped by section in form order (RAF_PROGRAM, LFP, IGF_PROGRAM, BRF, EFP), each with its rows in sort_order and a computed TOTAL. Utilization and disbursement percentages are computed. Optional section returns just that one.',
  })
  @ApiOkResponse({ type: FundUtilizationListResponseDto })
  @ApiBadRequestResponse({
    description: 'report_id missing or not a UUID, or an invalid filter',
  })
  @ApiForbiddenResponse({
    description:
      'Not the creator or preparer, not the approver of a SUBMITTED, UNDER_REVIEW or APPROVED report, and not an admin viewing an APPROVED report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  getFundUtilizations(
    @Query() query: QueryFundUtilizationDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findByReport(query, user);
  }

  @Get(':id')
  @Roles('Admin', 'Staff')
  @ApiOperation({ summary: 'Get one fund utilization row' })
  @ApiParam({ name: 'id', description: 'Fund utilization row id' })
  @ApiOkResponse({ type: FundUtilizationResponseDto })
  @ApiForbiddenResponse({
    description:
      'Not the creator or preparer, not the approver of a SUBMITTED, UNDER_REVIEW or APPROVED report, and not an admin viewing an APPROVED report',
  })
  @ApiNotFoundResponse({ description: 'Row not found' })
  getFundUtilization(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findOne(id, user);
  }

  @Post()
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary:
      'Add a fund utilization row to a UPR report (report preparer only)',
  })
  @ApiCreatedResponse({ type: FundUtilizationResponseDto })
  @ApiBadRequestResponse({
    description:
      'Invalid field, name missing for a named section, or name sent for BRF',
  })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  @ApiConflictResponse({
    description:
      'The report is not DRAFT or RETURNED, or it already has a BRF row',
  })
  createFundUtilization(
    @Body() dto: CreateFundUtilizationDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.create(dto, user);
  }

  // Declared before PUT :id so "reorder" is not taken for a Fund utilization row id.
  @Put('reorder')
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'Reorder one section of a UPR report (report preparer only)',
    description:
      "ids is the full list of the section's rows in the new order; each position becomes its sort_order.",
  })
  @ApiOkResponse({ type: FundUtilizationSectionDto })
  @ApiBadRequestResponse({
    description: 'ids does not list every row of that section exactly once',
  })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  reorderFundUtilizations(
    @Body() dto: ReorderFundUtilizationsDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.reorder(dto, user);
  }

  @Patch(':id/move')
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary:
      'Move a fund utilization row to a position within its section (report preparer only)',
  })
  @ApiParam({ name: 'id', description: 'Fund utilization row id' })
  @ApiOkResponse({
    type: FundUtilizationSectionDto,
    description: "The row's section in its new order",
  })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Row not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  moveFundUtilization(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MoveFundUtilizationDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.move(id, dto, user);
  }

  @Put(':id')
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'Update a fund utilization row (report preparer only)',
  })
  @ApiParam({ name: 'id', description: 'Fund utilization row id' })
  @ApiOkResponse({ type: FundUtilizationResponseDto })
  @ApiBadRequestResponse({
    description:
      'No fields provided, sort_order sent as null, name cleared on a named section, or name sent for BRF',
  })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Row not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  updateFundUtilization(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateFundUtilizationDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.update(id, dto, user);
  }

  @Delete(':id')
  @Roles('Admin', 'Staff')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Soft-delete a fund utilization row (report preparer only)',
  })
  @ApiParam({ name: 'id', description: 'Fund utilization row id' })
  @ApiNoContentResponse({ description: 'Row deleted' })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Row not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  removeFundUtilization(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<void> {
    return this.service.remove(id, user);
  }
}
