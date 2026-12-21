import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  StreamableFile,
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
  ApiProduces,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { MeReportService } from '../services/me-report.service';
import { JwtAuthGuard, RolesGuard } from '../../auth';
import { CurrentUser, Roles } from '../../auth';
import type { JwtPayload } from '../../common/interfaces';
import {
  CreateUprReportDto,
  QueryUprReportDto,
  UpdateUprReportDto,
  UprReportFullResponseDto,
  ReturnUprReportDto,
  StatusChangeDto,
  UprReportListResponseDto,
  UprReportResponseDto,
  UprReportStatusHistoryResponseDto,
} from '../dto';
import { PAGE, RequirePage } from '../../access-control/page-grant';

@ApiTags('M&E Report')
@ApiBearerAuth('JWT-auth')
@RequirePage(PAGE.UPR)
@Controller('upr-report')
@UseGuards(JwtAuthGuard, RolesGuard)
export class MeReportController {
  constructor(private readonly service: MeReportService) {}

  // A stored report printed as the M&E quarterly report PDF.
  @Get(':id/pdf')
  @Roles('Admin', 'Staff')
  @ApiOperation({ summary: 'Generate the M&E PDF for a stored UPR report' })
  @ApiParam({ name: 'id', description: 'UPR report id' })
  @ApiQuery({
    name: 'flatten',
    required: false,
    enum: ['true', 'false'],
    description:
      'Deprecated and ignored: the report is now printed by Chromium and has no form fields to flatten.',
  })
  @ApiProduces('application/pdf')
  @ApiOkResponse({
    description: 'The filled M&E quarterly report',
    content: {
      'application/pdf': { schema: { type: 'string', format: 'binary' } },
    },
  })
  // Content-Disposition is deliberately not set on the route: the renderer names the file after
  // the report's year and quarter, and a header set on the route would win over the one the
  // StreamableFile carries.
  @ApiForbiddenResponse({
    description:
      'Not the creator or preparer, not the approver of a SUBMITTED, UNDER_REVIEW or APPROVED report, and not an admin viewing an APPROVED report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  @Header('Content-Type', 'application/pdf')
  generate(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
    @Query('flatten') flatten?: string,
  ): Promise<StreamableFile> {
    return this.service.generateReport(id, user, flatten !== 'false');
  }

  // A stored report printed as the format 2 PDF: Annexes A to D, landscape.
  @Get(':id/annex-pdf')
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary:
      'Generate the format 2 PDF (Annexes A to D) for a stored UPR report',
  })
  @ApiParam({ name: 'id', description: 'UPR report id' })
  @ApiProduces('application/pdf')
  @ApiOkResponse({
    description:
      'The UPR quarterly report annexes: R&D/extension, infrastructure, repair and financial status',
    content: {
      'application/pdf': { schema: { type: 'string', format: 'binary' } },
    },
  })
  @ApiForbiddenResponse({
    description:
      'Not the creator or preparer, not the approver of a SUBMITTED, UNDER_REVIEW or APPROVED report, and not an admin viewing an APPROVED report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  @Header('Content-Type', 'application/pdf')
  generateAnnex(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<StreamableFile> {
    return this.service.generateAnnexReport(id, user);
  }

  @Get()
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'List UPR reports (paginated)',
    description:
      'Lists a report when you created it or are its preparer (any status), are its approver and it is SUBMITTED, UNDER_REVIEW or APPROVED, or are an Admin/SuperAdmin and it is APPROVED.',
  })
  @ApiOkResponse({ type: UprReportListResponseDto })
  getAllUprReport(
    @Query() query: QueryUprReportDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findAll(query, user);
  }

  @Get(':id')
  @Roles('Admin', 'Staff')
  @ApiOperation({ summary: 'Get specific UPR report' })
  @ApiParam({ name: 'id', description: 'UPR Report Id' })
  @ApiOkResponse({ type: UprReportResponseDto })
  @ApiForbiddenResponse({
    description:
      'Not the creator or preparer, not the approver of a SUBMITTED, UNDER_REVIEW or APPROVED report, and not an admin viewing an APPROVED report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  getUprReport(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findOne(id, user);
  }

  @Get(':id/full')
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'Get a UPR report with all its sections',
    description:
      'The report plus its initiatives, best practices, challenges, opportunities and future goals, each in form order.',
  })
  @ApiParam({ name: 'id', description: 'UPR Report Id' })
  @ApiOkResponse({ type: UprReportFullResponseDto })
  @ApiForbiddenResponse({
    description:
      'Not the creator or preparer, not the approver of a SUBMITTED, UNDER_REVIEW or APPROVED report, and not an admin viewing an APPROVED report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  getUprReportFull(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findFull(id, user);
  }

  @Post()
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'Create UPR report',
    description:
      'The signed-in user becomes created_by. prepared_by and approved_by are user ids: the preparer can see the report and the approver is the one who approves it. The approver must differ from the preparer and the creator.',
  })
  @ApiCreatedResponse({ type: UprReportResponseDto })
  @ApiBadRequestResponse({
    description:
      'Validation failed, prepared_by or approved_by is not an existing active user, or the approver is the preparer or the creator',
  })
  @ApiConflictResponse({
    description: 'A report for this office, fiscal year and quarter exists',
  })
  createUprReport(
    @Body() dto: CreateUprReportDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.create(dto, user.sub);
  }

  @Put(':id')
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'Update UPR report (only the user who prepared it)',
  })
  @ApiParam({ name: 'id', description: 'UPR Report Id' })
  @ApiOkResponse({ type: UprReportResponseDto })
  @ApiBadRequestResponse({ description: 'No updatable fields were provided' })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare this report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  @ApiConflictResponse({
    description:
      'The report is not DRAFT or RETURNED, or a report for this office, fiscal year and quarter exists',
  })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUprReportDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.update(id, dto, user);
  }

  @Delete(':id')
  @Roles('Admin', 'Staff')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Soft-delete UPR report (only the user who prepared it)',
  })
  @ApiParam({ name: 'id', description: 'UPR Report Id' })
  @ApiNoContentResponse({ description: 'Report deleted' })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare this report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  @ApiConflictResponse({
    description: 'The report is not DRAFT or RETURNED',
  })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<void> {
    return this.service.remove(id, user);
  }

  @Post(':id/submit')
  @Roles('Admin', 'Staff')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Submit a UPR report for review (report preparer only)',
    description:
      'DRAFT or RETURNED -> SUBMITTED. The report is locked for editing from here on.',
  })
  @ApiParam({ name: 'id', description: 'UPR Report Id' })
  @ApiOkResponse({ type: UprReportResponseDto })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare this report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  @ApiConflictResponse({
    description:
      'The report is not DRAFT or RETURNED, or it changed during the request',
  })
  submitUprReport(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: StatusChangeDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.changeStatus(id, 'submit', user, dto);
  }

  @Post(':id/start-review')
  // Any role: the assigned approver may be Staff. The service checks the real rule.
  @Roles('Admin', 'SuperAdmin', 'Staff')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Start reviewing a UPR report (assigned approver only)',
    description:
      'SUBMITTED -> UNDER_REVIEW. Reviewers cannot review their own report.',
  })
  @ApiParam({ name: 'id', description: 'UPR Report Id' })
  @ApiOkResponse({ type: UprReportResponseDto })
  @ApiForbiddenResponse({
    description:
      'Not the assigned approver of this report (an admin role is not enough), or the user created or prepares it',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  @ApiConflictResponse({
    description:
      'The report is not SUBMITTED, or it changed during the request',
  })
  startReviewUprReport(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: StatusChangeDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.changeStatus(id, 'start-review', user, dto);
  }

  @Post(':id/approve')
  // Any role: the assigned approver may be Staff. The service checks the real rule.
  @Roles('Admin', 'SuperAdmin', 'Staff')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Approve a UPR report (assigned approver only)',
    description:
      'UNDER_REVIEW -> APPROVED. Final; an approved report cannot be changed.',
  })
  @ApiParam({ name: 'id', description: 'UPR Report Id' })
  @ApiOkResponse({ type: UprReportResponseDto })
  @ApiForbiddenResponse({
    description:
      'Not the assigned approver of this report (an admin role is not enough), or the user created or prepares it',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  @ApiConflictResponse({
    description:
      'The report is not UNDER_REVIEW, or it changed during the request',
  })
  approveUprReport(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: StatusChangeDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.changeStatus(id, 'approve', user, dto);
  }

  @Post(':id/return')
  // Any role: the assigned approver may be Staff. The service checks the real rule.
  @Roles('Admin', 'SuperAdmin', 'Staff')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Return a UPR report to its preparer (assigned approver only)',
    description:
      'UNDER_REVIEW -> RETURNED. remarks is required. The preparer can edit it again and resubmit.',
  })
  @ApiParam({ name: 'id', description: 'UPR Report Id' })
  @ApiOkResponse({ type: UprReportResponseDto })
  @ApiForbiddenResponse({
    description:
      'Not the assigned approver of this report (an admin role is not enough), or the user created or prepares it',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  @ApiConflictResponse({
    description:
      'The report is not UNDER_REVIEW, or it changed during the request',
  })
  returnUprReport(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReturnUprReportDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.changeStatus(id, 'return', user, dto);
  }

  @Get(':id/history')
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'Status history of a UPR report',
    description:
      'Every status change, oldest first: who made it, from which status to which, remarks and when. The first entry is the creation (from_status null).',
  })
  @ApiParam({ name: 'id', description: 'UPR Report Id' })
  @ApiOkResponse({ type: [UprReportStatusHistoryResponseDto] })
  @ApiForbiddenResponse({
    description:
      'Not the creator or preparer, not the approver of a SUBMITTED, UNDER_REVIEW or APPROVED report, and not an admin viewing an APPROVED report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  getUprReportHistory(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findHistory(id, user);
  }
}
