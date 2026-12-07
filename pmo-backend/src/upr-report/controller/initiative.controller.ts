import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  ParseUUIDPipe,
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
import { InitiativeService } from '../services/initiative.service';
import { CurrentUser, Roles, RolesGuard } from '../../auth';
import type { JwtPayload } from '../../common/interfaces';
import {
  CreateInitiativeDto,
  InitiativeResponseDto,
  MoveInitiativeDto,
  QueryInitiativeDto,
  ReorderInitiativesDto,
  UpdateInitiativeDto,
} from '../dto';
import { PAGE, RequirePage } from '../../access-control/page-grant';

@ApiTags('M&E Initiatives')
@ApiBearerAuth('JWT-auth')
@RequirePage(PAGE.UPR)
@Controller('upr/initiatives')
// JwtAuthGuard is global (app.module); RolesGuard enforces @Roles on each route.
@UseGuards(RolesGuard)
export class InitiativeController {
  constructor(private readonly service: InitiativeService) {}

  @Get()
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'List the initiatives of a UPR report',
    description: 'Ordered by sort_order, the order they appear on the form',
  })
  @ApiOkResponse({ type: [InitiativeResponseDto] })
  @ApiBadRequestResponse({ description: 'report_id missing or not a UUID' })
  @ApiForbiddenResponse({
    description:
      'Not the creator or preparer, not the approver of a SUBMITTED, UNDER_REVIEW or APPROVED report, and not an admin viewing an APPROVED report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  getUprInitiatives(
    @Query() query: QueryInitiativeDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findByReport(query, user);
  }

  @Get(':id')
  @Roles('Admin', 'Staff')
  @ApiParam({
    name: 'id',
    description: 'UPR initiative id',
  })
  @ApiOperation({
    summary: 'Get specific UPR initiative',
    description: 'Retrieves a specific UPR initiative by its ID',
  })
  @ApiOkResponse({ type: InitiativeResponseDto })
  @ApiForbiddenResponse({
    description:
      'Not the creator or preparer, not the approver of a SUBMITTED, UNDER_REVIEW or APPROVED report, and not an admin viewing an APPROVED report',
  })
  @ApiNotFoundResponse({ description: 'Initiative not found' })
  getUprInitiative(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findInitiative(id, user);
  }

  @Post()
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'Add an initiative to a UPR report (report preparer only)',
  })
  @ApiCreatedResponse({ type: InitiativeResponseDto })
  @ApiBadRequestResponse({
    description: 'Invalid body or attachment not linkable',
  })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Report or attachment not found' })
  @ApiConflictResponse({
    description:
      'The report is not DRAFT or RETURNED, or the attachment is already linked',
  })
  createUprInitiative(
    @Body() dto: CreateInitiativeDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.create(dto, user);
  }

  // Declared before PUT :id so "reorder" is not taken for an initiative id.
  @Put('reorder')
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'Reorder all initiatives of a UPR report (report preparer only)',
    description:
      'ids is the full list in the new order; each position becomes its sort_order.',
  })
  @ApiOkResponse({ type: [InitiativeResponseDto] })
  @ApiBadRequestResponse({
    description:
      'ids does not list every initiative of the report exactly once',
  })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  reorderUprInitiatives(
    @Body() dto: ReorderInitiativesDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.reorder(dto, user);
  }

  @Patch(':id/move')
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'Move a UPR initiative to a position (report preparer only)',
  })
  @ApiParam({ name: 'id', description: 'UPR initiative id' })
  @ApiOkResponse({
    type: [InitiativeResponseDto],
    description: "The report's initiatives in their new order",
  })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Initiative not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  moveUprInitiative(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MoveInitiativeDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.move(id, dto, user);
  }

  @Put(':id')
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'Update a UPR initiative (report preparer only)',
  })
  @ApiParam({ name: 'id', description: 'UPR initiative id' })
  @ApiOkResponse({ type: InitiativeResponseDto })
  @ApiBadRequestResponse({
    description: 'No fields, a null required field, or attachment not linkable',
  })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Initiative or attachment not found' })
  @ApiConflictResponse({
    description:
      'The report is not DRAFT or RETURNED, or the attachment is already linked',
  })
  updateUprInitiative(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateInitiativeDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.update(id, dto, user);
  }

  @Delete(':id')
  @Roles('Admin', 'Staff')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Soft-delete a UPR initiative (report preparer only)',
  })
  @ApiParam({ name: 'id', description: 'UPR initiative id' })
  @ApiNoContentResponse({ description: 'Initiative deleted' })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Initiative not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  removeUprInitiative(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<void> {
    return this.service.remove(id, user);
  }
}
