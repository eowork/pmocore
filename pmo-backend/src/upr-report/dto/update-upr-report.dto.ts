import { PartialType } from '@nestjs/swagger';
import { CreateUprReportDto } from './create-upr-report.dto';

/**
 * Body for PUT /upr-report/:id.
 *
 * The same editable fields as create (office_name, fiscal_year, quarter,
 * unit_office_profile, quality_objective, prepared_by), all optional, with the same
 * validation. approved_by is set only by the approve action.
 * Only the fields sent are changed.
 *
 * status and created_by are not here on purpose: the owner cannot be reassigned, and
 * status changes belong to a review workflow, not to editing the report. With the global
 * ValidationPipe (whitelist + forbidNonWhitelisted), sending either one is a 400.
 */
export class UpdateUprReportDto extends PartialType(CreateUprReportDto) {}
