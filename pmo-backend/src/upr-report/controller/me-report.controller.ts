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

  // Fills the template with a static sample. Temporary: there is no database
  // behind the M&E report yet.
  @Get('test-generate')
  @Roles()
  @ApiOperation({ summary: 'Generate the M&E PDF from static sample data' })
  @ApiQuery({
    name: 'flatten',
    required: false,
    enum: ['true', 'false'],
    description:
      'false keeps the AcroForm fields editable; anything else flattens them.',
  })
  // Swagger needs the media type and a binary schema to describe the body, and
  // Swagger UI only offers a download link when Content-Disposition says
  // attachment (or the type is application/octet-stream) — with inline it prints
  // the raw PDF as text instead.
  @ApiProduces('application/pdf')
  @ApiOkResponse({
    description: 'The filled M&E quarterly report',
    content: {
      'application/pdf': { schema: { type: 'string', format: 'binary' } },
    },
  })
  @Header('Content-Type', 'application/pdf')
  @Header(
    'Content-Disposition',
    'attachment; filename="me-quarterly-report-test.pdf"',
  )
  testGenerate(@Query('flatten') flatten?: string): Promise<StreamableFile> {
    return this.service.generateTestReport(flatten !== 'false');
  }

  // The real thing: a stored report rendered onto the same template.
  @Get(':id/pdf')
  @Roles()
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
  // Content-Disposition is deliberately not set here the way it is above: the renderer names
  // the file after the report's year and quarter, and a header set on the route would win over
  // the one the StreamableFile carries.
  @Header('Content-Type', 'application/pdf')
  generate(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('flatten') flatten?: string,
  ): Promise<StreamableFile> {
    return this.service.generateReport(id, flatten !== 'false');
  }

  @Get()
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'List UPR reports (paginated)',
    description:
      'Admin and SuperAdmin see every report; other users only the reports they prepared.',
  })
  @ApiOkResponse({ type: UprReportListResponseDto })
  getAllUprReport(
    @Query() query: QueryUprReportDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findAll(query, user);
  }

  // Declared after the static GET routes (test-generate) so they are matched first.
  @Get(':id')
  @Roles('Admin', 'Staff')
  @ApiOperation({ summary: 'Get specific UPR report' })
  @ApiParam({ name: 'id', description: 'UPR Report Id' })
  @ApiOkResponse({ type: UprReportResponseDto })
  @ApiForbiddenResponse({
    description: 'Not Admin/SuperAdmin and did not prepare this report',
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
    description: 'Not Admin/SuperAdmin and did not prepare this report',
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
