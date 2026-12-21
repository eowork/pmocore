import {
  ApiProperty,
  ApiPropertyOptional,
  OmitType,
  PartialType,
} from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import type { UprPhysicalProject } from '../../database/entities/upr-physical-project.entity';
import { UprFundingType, UprPhysicalAnnex } from '../enums';
import {
  MoveReportSectionDto,
  ReorderReportSectionDto,
  ReportSectionQueryDto,
} from './report-section.dto';
import {
  AMOUNT_REGEX,
  DATE_REGEX,
  PERCENT_REGEX,
  toDateOnly,
  toDecimalString,
  toFixed2,
  trim,
} from './annex-fields';

const amountMessage = (field: string) =>
  `${field} must be a non-negative amount with at most 13 digits and 2 decimals`;
const dateMessage = (field: string) =>
  `${field} must be a date in YYYY-MM-DD format`;
const percentMessage = (field: string) =>
  `${field} must be between 0 and 100 with at most 2 decimals`;

/**
 * Body for POST /upr/physical-projects.
 *
 * Which fields are allowed depends on annex, and the service checks that (400):
 *  - INFRASTRUCTURE (Annex B): funding_type required; remarks and construction_project_id
 *    allowed; details and repair_project_id must be absent.
 *  - REPAIR (Annex C): funding_type, remarks and construction_project_id must be absent;
 *    details and repair_project_id allowed.
 */
export class CreatePhysicalProjectDto {
  @ApiProperty({ format: 'uuid', description: 'The UPR report to add it to' })
  @IsUUID()
  report_id!: string;

  @ApiProperty({
    enum: UprPhysicalAnnex,
    description:
      'INFRASTRUCTURE (Annex B) or REPAIR (Annex C: repair, maintenance and fabrication)',
  })
  @IsEnum(UprPhysicalAnnex)
  annex!: UprPhysicalAnnex;

  @ApiPropertyOptional({
    enum: UprFundingType,
    nullable: true,
    description:
      'Locally or Externally Funded Projects. Required for INFRASTRUCTURE, must be absent or null for REPAIR.',
  })
  @IsOptional()
  @IsEnum(UprFundingType)
  funding_type?: UprFundingType | null;

  @ApiProperty({
    example: 2026,
    description: 'The "Summary for F.Y." year the project is listed under',
  })
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2100)
  fiscal_year!: number;

  @ApiProperty({ description: 'Project title' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  title!: string;

  @ApiPropertyOptional({
    type: String,
    example: '25000000.00',
    nullable: true,
    description: 'Original total contract/project cost',
  })
  @IsOptional()
  @Transform(toDecimalString)
  @Matches(AMOUNT_REGEX, { message: amountMessage('original_cost') })
  original_cost?: string | null;

  @ApiPropertyOptional({
    type: String,
    example: '26500000.00',
    nullable: true,
    description: 'Revised total contract/project cost',
  })
  @IsOptional()
  @Transform(toDecimalString)
  @Matches(AMOUNT_REGEX, { message: amountMessage('revised_cost') })
  revised_cost?: string | null;

  @ApiPropertyOptional({
    maxLength: 100,
    nullable: true,
    description: 'Variation Order No. of the revised cost',
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  revised_cost_vo_no?: string | null;

  @ApiPropertyOptional({
    format: 'date',
    example: '2026-02-01',
    nullable: true,
  })
  @IsOptional()
  @Matches(DATE_REGEX, { message: dateMessage('date_started') })
  @IsDateString({ strict: true })
  date_started?: string | null;

  @ApiPropertyOptional({
    maxLength: 255,
    nullable: true,
    description:
      'Contractor, or the implementing office/unit if no contractor is involved',
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(255)
  contractor?: string | null;

  @ApiPropertyOptional({
    format: 'date',
    example: '2026-11-30',
    nullable: true,
    description: 'Original target date of completion. Not before date_started.',
  })
  @IsOptional()
  @Matches(DATE_REGEX, { message: dateMessage('original_completion') })
  @IsDateString({ strict: true })
  original_completion?: string | null;

  @ApiPropertyOptional({
    format: 'date',
    example: '2027-01-31',
    nullable: true,
    description: 'Revised target date of completion. Not before date_started.',
  })
  @IsOptional()
  @Matches(DATE_REGEX, { message: dateMessage('revised_completion') })
  @IsDateString({ strict: true })
  revised_completion?: string | null;

  @ApiPropertyOptional({
    maxLength: 100,
    nullable: true,
    description: 'Variation Order No. of the revised contract duration',
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  revised_completion_vo_no?: string | null;

  @ApiPropertyOptional({
    type: String,
    example: '80.00',
    nullable: true,
    description: 'Status: target accomplishment rate in percent (0-100)',
  })
  @IsOptional()
  @Transform(toDecimalString)
  @Matches(PERCENT_REGEX, { message: percentMessage('status_target_pct') })
  status_target_pct?: string | null;

  @ApiPropertyOptional({
    type: String,
    example: '72.25',
    nullable: true,
    description: 'Status: actual accomplishment rate in percent (0-100)',
  })
  @IsOptional()
  @Transform(toDecimalString)
  @Matches(PERCENT_REGEX, { message: percentMessage('status_actual_pct') })
  status_actual_pct?: string | null;

  @ApiPropertyOptional({
    format: 'date',
    example: '2026-09-30',
    nullable: true,
    description: 'The date the target and actual rates refer to',
  })
  @IsOptional()
  @Matches(DATE_REGEX, { message: dateMessage('status_as_of') })
  @IsDateString({ strict: true })
  status_as_of?: string | null;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Remarks. INFRASTRUCTURE only.',
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  remarks?: string | null;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Details of repair/maintenance/fabrication. REPAIR only.',
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  details?: string | null;

  @ApiPropertyOptional({
    maxLength: 2048,
    nullable: true,
    description: 'Link to MOVs/photo documentation',
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(2048)
  mov_link?: string | null;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description:
      'Construction project the row was prefilled from. INFRASTRUCTURE only.',
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsUUID()
  construction_project_id?: string | null;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description: 'Repair project the row was prefilled from. REPAIR only.',
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsUUID()
  repair_project_id?: string | null;

  @ApiPropertyOptional({
    minimum: 1,
    description:
      'Position within its table (report, annex, fiscal year, funding type). Defaults to the end.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  sort_order?: number;
}

/**
 * Body for PUT /upr/physical-projects/:id. Every create field except report_id, all
 * optional. Optional columns accept null to clear them; null for annex, fiscal_year,
 * title or sort_order is a 400. The annex rules are checked against the row as it will
 * be after the update, so switching annex needs the other annex's fields cleared too.
 *
 * Changing annex, fiscal_year or funding_type moves the project to another table; it goes
 * to the end of that table unless sort_order is sent too.
 */
export class UpdatePhysicalProjectDto extends PartialType(
  OmitType(CreatePhysicalProjectDto, ['report_id'] as const),
) {}

/** Query string for GET /upr/physical-projects. Filters narrow the list to one table. */
export class QueryPhysicalProjectDto extends ReportSectionQueryDto {
  @ApiPropertyOptional({ enum: UprPhysicalAnnex })
  @IsOptional()
  @IsEnum(UprPhysicalAnnex)
  annex?: UprPhysicalAnnex;

  @ApiPropertyOptional({ example: 2026 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2100)
  fiscal_year?: number;

  @ApiPropertyOptional({ enum: UprFundingType })
  @IsOptional()
  @IsEnum(UprFundingType)
  funding_type?: UprFundingType;
}

/**
 * Body for PUT /upr/physical-projects/reorder. Reorders one table: ids must list every live
 * project of that report, annex, fiscal year and funding type exactly once. funding_type
 * is required for INFRASTRUCTURE and must be omitted for REPAIR.
 */
export class ReorderPhysicalProjectsDto extends ReorderReportSectionDto {
  @ApiProperty({ enum: UprPhysicalAnnex })
  @IsEnum(UprPhysicalAnnex)
  annex!: UprPhysicalAnnex;

  @ApiProperty({ example: 2026 })
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2100)
  fiscal_year!: number;

  @ApiPropertyOptional({
    enum: UprFundingType,
    description: 'Required for INFRASTRUCTURE, omitted for REPAIR',
  })
  @IsOptional()
  @IsEnum(UprFundingType)
  funding_type?: UprFundingType | null;
}

/** Body for PATCH /upr/physical-projects/:id/move. Moves within the project's own table. */
export class MovePhysicalProjectDto extends MoveReportSectionDto {}

/** One Annex B/C project in the API response. */
export class PhysicalProjectResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid', description: 'The UPR report it belongs to' })
  report_id!: string;

  @ApiProperty({ enum: UprPhysicalAnnex })
  annex!: UprPhysicalAnnex;

  @ApiPropertyOptional({ enum: UprFundingType, nullable: true })
  funding_type!: UprFundingType | null;

  @ApiProperty()
  fiscal_year!: number;

  @ApiProperty()
  title!: string;

  @ApiPropertyOptional({ type: String, example: '25000000.00', nullable: true })
  original_cost!: string | null;

  @ApiPropertyOptional({ type: String, example: '26500000.00', nullable: true })
  revised_cost!: string | null;

  @ApiPropertyOptional({ nullable: true })
  revised_cost_vo_no!: string | null;

  @ApiPropertyOptional({ format: 'date', nullable: true })
  date_started!: string | null;

  @ApiPropertyOptional({ nullable: true })
  contractor!: string | null;

  @ApiPropertyOptional({ format: 'date', nullable: true })
  original_completion!: string | null;

  @ApiPropertyOptional({ format: 'date', nullable: true })
  revised_completion!: string | null;

  @ApiPropertyOptional({ nullable: true })
  revised_completion_vo_no!: string | null;

  @ApiPropertyOptional({ type: String, example: '80.00', nullable: true })
  status_target_pct!: string | null;

  @ApiPropertyOptional({ type: String, example: '72.25', nullable: true })
  status_actual_pct!: string | null;

  @ApiPropertyOptional({ format: 'date', nullable: true })
  status_as_of!: string | null;

  @ApiPropertyOptional({ nullable: true })
  remarks!: string | null;

  @ApiPropertyOptional({ nullable: true })
  details!: string | null;

  @ApiPropertyOptional({ nullable: true })
  mov_link!: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  construction_project_id!: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  repair_project_id!: string | null;

  @ApiProperty()
  sort_order!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updated_at!: Date;

  /** Ids are read from the foreign keys, so no relation needs to be loaded. */
  static fromEntity(project: UprPhysicalProject): PhysicalProjectResponseDto {
    return {
      id: project.id,
      report_id: project.report.id,
      annex: project.annex,
      funding_type: project.funding_type ?? null,
      fiscal_year: project.fiscal_year,
      title: project.title,
      original_cost: toFixed2(project.original_cost),
      revised_cost: toFixed2(project.revised_cost),
      revised_cost_vo_no: project.revised_cost_vo_no ?? null,
      date_started: toDateOnly(project.date_started),
      contractor: project.contractor ?? null,
      original_completion: toDateOnly(project.original_completion),
      revised_completion: toDateOnly(project.revised_completion),
      revised_completion_vo_no: project.revised_completion_vo_no ?? null,
      status_target_pct: toFixed2(project.status_target_pct),
      status_actual_pct: toFixed2(project.status_actual_pct),
      status_as_of: toDateOnly(project.status_as_of),
      remarks: project.remarks ?? null,
      details: project.details ?? null,
      mov_link: project.mov_link ?? null,
      construction_project_id: project.construction_project?.id ?? null,
      repair_project_id: project.repair_project?.id ?? null,
      sort_order: project.sort_order,
      created_at: project.created_at,
      updated_at: project.updated_at,
    };
  }
}
