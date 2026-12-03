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
  UprReportListResponseDto,
  UprReportResponseDto,
} from '../dto';

@ApiTags('M&E Report')
@ApiBearerAuth('JWT-auth')
@Controller('upr-report')
@UseGuards(JwtAuthGuard, RolesGuard)
export class MeReportController {
  constructor(private readonly service: MeReportService) {}

  // A stored report rendered onto the M&E PDF template.
  @Get(':id/pdf')
  @Roles('Admin', 'Staff')
  @ApiOperation({ summary: 'Generate the M&E PDF for a stored UPR report' })
  @ApiParam({ name: 'id', description: 'UPR report id' })
  @ApiQuery({
    name: 'flatten',
    required: false,
    enum: ['true', 'false'],
    description:
      'false keeps the AcroForm fields editable; anything else flattens them.',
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
      'Not the preparer, and not an admin viewing a SUBMITTED, UNDER_REVIEW or APPROVED report',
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

  @Get()
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'List UPR reports (paginated)',
    description:
      'Everyone sees the reports they prepared. Admin and SuperAdmin also see other users’ SUBMITTED, UNDER_REVIEW and APPROVED reports.',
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
      'Not the preparer, and not an admin viewing a SUBMITTED, UNDER_REVIEW or APPROVED report',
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
      'Not the preparer, and not an admin viewing a SUBMITTED, UNDER_REVIEW or APPROVED report',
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
  @ApiOperation({ summary: 'Create UPR report' })
  @ApiCreatedResponse({ type: UprReportResponseDto })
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
}
