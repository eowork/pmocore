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
import { ChallengesOpportunityService } from '../services/challenges-opportunity.service';
import { CurrentUser, Roles, RolesGuard } from '../../auth';
import type { JwtPayload } from '../../common/interfaces';
import {
  ChallengeOpportunityResponseDto,
  CreateChallengeOpportunityDto,
  MoveChallengeOpportunityDto,
  QueryChallengeOpportunityDto,
  ReorderChallengesOpportunitiesDto,
  UpdateChallengeOpportunityDto,
} from '../dto';
import { PAGE, RequirePage } from '../../access-control/page-grant';

@ApiTags('M&E Challenges and Opportunities')
@ApiBearerAuth('JWT-auth')
@RequirePage(PAGE.UPR)
@Controller('upr/challenges-opportunities')
// JwtAuthGuard is global (app.module); RolesGuard enforces @Roles on each route.
@UseGuards(RolesGuard)
export class ChallengesOpportunityController {
  constructor(private readonly service: ChallengesOpportunityService) {}

  @Get()
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'List the challenges and opportunities of a UPR report',
    description:
      'Challenges first, then opportunities, each in sort_order. Filter with item_type.',
  })
  @ApiOkResponse({ type: [ChallengeOpportunityResponseDto] })
  @ApiBadRequestResponse({ description: 'Invalid report_id or item_type' })
  @ApiForbiddenResponse({
    description:
      'Not the creator or preparer, not the approver of a SUBMITTED, UNDER_REVIEW or APPROVED report, and not an admin viewing an APPROVED report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  getChallengesOpportunities(
    @Query() query: QueryChallengeOpportunityDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findByReport(query, user);
  }

  @Get(':id')
  @Roles('Admin', 'Staff')
  @ApiOperation({ summary: 'Get specific UPR challenge or opportunity' })
  @ApiParam({ name: 'id', description: 'UPR challenge/opportunity id' })
  @ApiOkResponse({ type: ChallengeOpportunityResponseDto })
  @ApiForbiddenResponse({
    description:
      'Not the creator or preparer, not the approver of a SUBMITTED, UNDER_REVIEW or APPROVED report, and not an admin viewing an APPROVED report',
  })
  @ApiNotFoundResponse({ description: 'Not found' })
  getChallengeOpportunity(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findOne(id, user);
  }

  @Post()
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary:
      'Add a challenge or opportunity to a UPR report (report preparer only)',
  })
  @ApiCreatedResponse({ type: ChallengeOpportunityResponseDto })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  createChallengeOpportunity(
    @Body() dto: CreateChallengeOpportunityDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.create(dto, user);
  }

  // Declared before PUT :id so "reorder" is not taken for an id.
  @Put('reorder')
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary:
      'Reorder the challenges or the opportunities of a UPR report (report preparer only)',
    description:
      'Reorders the item_type list only; ids is that full list in the new order.',
  })
  @ApiOkResponse({ type: [ChallengeOpportunityResponseDto] })
  @ApiBadRequestResponse({
    description: 'ids does not list every row of that list exactly once',
  })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  reorderChallengesOpportunities(
    @Body() dto: ReorderChallengesOpportunitiesDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.reorder(dto, user);
  }

  @Patch(':id/move')
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary:
      'Move a challenge or opportunity within its list (report preparer only)',
  })
  @ApiParam({ name: 'id', description: 'UPR challenge/opportunity id' })
  @ApiOkResponse({
    type: [ChallengeOpportunityResponseDto],
    description: 'Its list in the new order',
  })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  moveChallengeOpportunity(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MoveChallengeOpportunityDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.move(id, dto, user);
  }

  @Put(':id')
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'Update a UPR challenge or opportunity (report preparer only)',
  })
  @ApiParam({ name: 'id', description: 'UPR challenge/opportunity id' })
  @ApiOkResponse({ type: ChallengeOpportunityResponseDto })
  @ApiBadRequestResponse({
    description: 'No fields provided, or a field sent as null',
  })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  updateChallengeOpportunity(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateChallengeOpportunityDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.update(id, dto, user);
  }

  @Delete(':id')
  @Roles('Admin', 'Staff')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary:
      'Soft-delete a UPR challenge or opportunity (report preparer only)',
  })
  @ApiParam({ name: 'id', description: 'UPR challenge/opportunity id' })
  @ApiNoContentResponse({ description: 'Deleted' })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  removeChallengeOpportunity(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<void> {
    return this.service.remove(id, user);
  }
}
