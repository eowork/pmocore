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
import { BestPracticesService } from '../services/best-practices.service';
import { CurrentUser, Roles, RolesGuard } from '../../auth';
import type { JwtPayload } from '../../common/interfaces';
import {
  BestPracticeResponseDto,
  CreateBestPracticeDto,
  MoveBestPracticeDto,
  QueryBestPracticeDto,
  ReorderBestPracticesDto,
  UpdateBestPracticeDto,
} from '../dto';
import { PAGE, RequirePage } from '../../access-control/page-grant';

@ApiTags('M&E Best Practices')
@ApiBearerAuth('JWT-auth')
@RequirePage(PAGE.UPR)
@Controller('upr/best-practices')
// JwtAuthGuard is global (app.module); RolesGuard enforces @Roles on each route.
@UseGuards(RolesGuard)
export class BestPracticesController {
  constructor(private readonly service: BestPracticesService) {}

  @Get()
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'List the best practices of a UPR report',
    description: 'Ordered by sort_order, the order they appear on the form',
  })
  @ApiOkResponse({ type: [BestPracticeResponseDto] })
  @ApiBadRequestResponse({ description: 'report_id missing or not a UUID' })
  @ApiForbiddenResponse({
    description:
      'Not the creator or preparer, not the approver of a SUBMITTED, UNDER_REVIEW or APPROVED report, and not an admin viewing an APPROVED report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  getBestPractices(
    @Query() query: QueryBestPracticeDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findByReport(query, user);
  }

  @Get(':id')
  @Roles('Admin', 'Staff')
  @ApiOperation({ summary: 'Get specific UPR best practice' })
  @ApiParam({ name: 'id', description: 'UPR best practice id' })
  @ApiOkResponse({ type: BestPracticeResponseDto })
  @ApiForbiddenResponse({
    description:
      'Not the creator or preparer, not the approver of a SUBMITTED, UNDER_REVIEW or APPROVED report, and not an admin viewing an APPROVED report',
  })
  @ApiNotFoundResponse({ description: 'Best practice not found' })
  getBestPractice(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findOne(id, user);
  }

  @Post()
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'Add a best practice to a UPR report (report preparer only)',
  })
  @ApiCreatedResponse({ type: BestPracticeResponseDto })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  createBestPractice(
    @Body() dto: CreateBestPracticeDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.create(dto, user);
  }

  // Declared before PUT :id so "reorder" is not taken for a best practice id.
  @Put('reorder')
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary:
      'Reorder all best practices of a UPR report (report preparer only)',
    description:
      'ids is the full list in the new order; each position becomes its sort_order.',
  })
  @ApiOkResponse({ type: [BestPracticeResponseDto] })
  @ApiBadRequestResponse({
    description:
      'ids does not list every best practice of the report exactly once',
  })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  reorderBestPractices(
    @Body() dto: ReorderBestPracticesDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.reorder(dto, user);
  }

  @Patch(':id/move')
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'Move a UPR best practice to a position (report preparer only)',
  })
  @ApiParam({ name: 'id', description: 'UPR best practice id' })
  @ApiOkResponse({
    type: [BestPracticeResponseDto],
    description: "The report's best practices in their new order",
  })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Best practice not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  moveBestPractice(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MoveBestPracticeDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.move(id, dto, user);
  }

  @Put(':id')
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'Update a UPR best practice (report preparer only)',
  })
  @ApiParam({ name: 'id', description: 'UPR best practice id' })
  @ApiOkResponse({ type: BestPracticeResponseDto })
  @ApiBadRequestResponse({
    description: 'No fields provided, or a field sent as null',
  })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Best practice not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  updateBestPractice(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBestPracticeDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.update(id, dto, user);
  }

  @Delete(':id')
  @Roles('Admin', 'Staff')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Soft-delete a UPR best practice (report preparer only)',
  })
  @ApiParam({ name: 'id', description: 'UPR best practice id' })
  @ApiNoContentResponse({ description: 'Best practice deleted' })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Best practice not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  removeBestPractice(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<void> {
    return this.service.remove(id, user);
  }
}
