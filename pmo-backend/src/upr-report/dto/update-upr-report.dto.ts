import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateUprReportDto } from './create-upr-report.dto';

/**
 * Body for PUT /upr-report/:id.
 *
 * The same editable fields as create (office_name, fiscal_year, quarter,
 * unit_office_profile, quality_objective, prepared_by), all optional, with the same
 * validation. Only the fields sent are changed.
 *
 * status, created_by and approved_by are not here on purpose: the owner cannot be
 * reassigned, the approver is fixed when the report is created, and status changes belong
 * to a review workflow, not to editing the report. With the global ValidationPipe
 * (whitelist + forbidNonWhitelisted), sending any of them is a 400.
 */
export class UpdateUprReportDto extends PartialType(
  OmitType(CreateUprReportDto, ['approved_by'] as const),
) {}
