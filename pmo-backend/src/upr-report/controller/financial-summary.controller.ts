import { Body, Controller, Get, Put, Query, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { FinancialSummaryService } from '../services/financial-summary.service';
import { CurrentUser, Roles, RolesGuard } from '../../auth';
import type { JwtPayload } from '../../common/interfaces';
import {
  FinancialSummaryResponseDto,
  QueryFinancialSummaryDto,
  UpsertFinancialSummaryDto,
} from '../dto';
import { PAGE, RequirePage } from '../../access-control/page-grant';

@ApiTags('M&E Annex D.1 Financial Summary')
@ApiBearerAuth('JWT-auth')
@RequirePage(PAGE.UPR)
@Controller('upr/financial-summaries')
// JwtAuthGuard is global (app.module); RolesGuard enforces @Roles on each route.
@UseGuards(RolesGuard)
export class FinancialSummaryController {
  constructor(private readonly service: FinancialSummaryService) {}

  @Get()
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary:
      'Get the D.1 Summary of Obligations and Disbursements of a UPR report',
    description:
      'Always the full grid: RAF, IGF, BRF, each with PS, MOOE, CO and a Grand Total. Budget Utilization Rate and Disbursement Rate are computed.',
  })
  @ApiOkResponse({ type: FinancialSummaryResponseDto })
  @ApiBadRequestResponse({ description: 'report_id missing or not a UUID' })
  @ApiForbiddenResponse({
    description:
      'Not the creator or preparer, not the approver of a SUBMITTED, UNDER_REVIEW or APPROVED report, and not an admin viewing an APPROVED report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  getFinancialSummary(
    @Query() query: QueryFinancialSummaryDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findByReport(query, user);
  }

  @Put()
  @Roles('Admin', 'Staff')
  @ApiOperation({
    summary: 'Save D.1 cells of a UPR report (report preparer only)',
    description:
      'Creates or updates each listed fund + expense class cell. Amounts left out are unchanged; null clears one. Cells not listed are unchanged. Returns the full grid.',
  })
  @ApiOkResponse({ type: FinancialSummaryResponseDto })
  @ApiBadRequestResponse({
    description:
      'Invalid amount, unknown fund or expense class, or a cell listed more than once',
  })
  @ApiForbiddenResponse({
    description: 'The current user did not prepare the report',
  })
  @ApiNotFoundResponse({ description: 'Report not found' })
  @ApiConflictResponse({ description: 'The report is not DRAFT or RETURNED' })
  upsertFinancialSummary(
    @Body() dto: UpsertFinancialSummaryDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.upsert(dto, user);
  }
}
