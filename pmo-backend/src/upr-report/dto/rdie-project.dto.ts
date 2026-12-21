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
} from 'class-validator';
import type { UprRdieProject } from '../../database/entities/upr-rdie-project.entity';
import { RdieCategory, UprFundingType } from '../enums';
import {
  MoveReportSectionDto,
  ReorderReportSectionDto,
  ReportSectionQueryDto,
} from './report-section.dto';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

// Amounts arrive as a JSON number or a numeric string. Both are turned into a string so the
// regex below checks the digits; the service stores them unchanged (decimal(15,2)).
const toDecimalString = ({ value }: { value: unknown }) =>
  typeof value === 'number' && Number.isFinite(value)
    ? String(value)
    : trim({ value });

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
// decimal(15,2): up to 13 digits before the point, up to 2 after, never negative.
const AMOUNT_REGEX = /^\d{1,13}(\.\d{1,2})?$/;
// decimal(5,2) between 0 and 100.
const PERCENT_REGEX = /^(100(\.0{1,2})?|\d{1,2}(\.\d{1,2})?)$/;

/** Body for POST /upr/rdie-projects. */
export class CreateRdieProjectDto {
  @ApiProperty({ format: 'uuid', description: 'The UPR report to add it to' })
  @IsUUID()
  report_id!: string;

  @ApiProperty({
    enum: RdieCategory,
    description:
      'Summary of Research Projects or Summary of Extension Projects',
  })
  @IsEnum(RdieCategory)
  category!: RdieCategory;

  @ApiProperty({
    enum: UprFundingType,
    description: 'Locally Funded or Externally Funded Projects',
  })
  @IsEnum(UprFundingType)
  funding_type!: UprFundingType;

  @ApiProperty({
    example: 2026,
    description:
      'The "Summary for F.Y." year the project is listed under. May differ from the report year for carried-over projects.',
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
    example: '1500000.00',
    nullable: true,
    description: 'Total cost. A number or numeric string, up to 2 decimals.',
  })
  @IsOptional()
  @Transform(toDecimalString)
  @Matches(AMOUNT_REGEX, {
    message:
      'total_cost must be a non-negative amount with at most 13 digits and 2 decimals',
  })
  total_cost?: string | null;

  @ApiPropertyOptional({ maxLength: 255, nullable: true })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(255)
  funding_source?: string | null;

  @ApiPropertyOptional({ maxLength: 255, nullable: true })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(255)
  proponent?: string | null;

  @ApiPropertyOptional({
    format: 'date',
    example: '2026-01-15',
    nullable: true,
  })
  @IsOptional()
  @Matches(DATE_REGEX, {
    message: 'date_started must be a date in YYYY-MM-DD format',
  })
  @IsDateString({ strict: true })
  date_started?: string | null;

  @ApiPropertyOptional({
    format: 'date',
    example: '2026-12-31',
    nullable: true,
    description: 'Target date of completion. Not before date_started.',
  })
  @IsOptional()
  @Matches(DATE_REGEX, {
    message: 'target_completion must be a date in YYYY-MM-DD format',
  })
  @IsDateString({ strict: true })
  target_completion?: string | null;

  @ApiPropertyOptional({
    type: String,
    example: '75.00',
    nullable: true,
    description: 'Status: target accomplishment rate in percent (0-100)',
  })
  @IsOptional()
  @Transform(toDecimalString)
  @Matches(PERCENT_REGEX, {
    message:
      'status_target_pct must be between 0 and 100 with at most 2 decimals',
  })
  status_target_pct?: string | null;

  @ApiPropertyOptional({
    type: String,
    example: '60.50',
    nullable: true,
    description: 'Status: actual accomplishment rate in percent (0-100)',
  })
  @IsOptional()
  @Transform(toDecimalString)
  @Matches(PERCENT_REGEX, {
    message:
      'status_actual_pct must be between 0 and 100 with at most 2 decimals',
  })
  status_actual_pct?: string | null;

  @ApiPropertyOptional({
    format: 'date',
    example: '2026-09-30',
    nullable: true,
    description: 'The date the target and actual rates refer to',
  })
  @IsOptional()
  @Matches(DATE_REGEX, {
    message: 'status_as_of must be a date in YYYY-MM-DD format',
  })
  @IsDateString({ strict: true })
  status_as_of?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Transform(trim)
  @IsString()
  major_accomplishments?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Transform(trim)
  @IsString()
  remarks?: string | null;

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
    minimum: 1,
    description:
      'Position within its table (report, category, fiscal year, funding type). Defaults to the end.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  sort_order?: number;
}

/**
 * Body for PUT /upr/rdie-projects/:id. Every create field except report_id, all optional.
 * Optional columns accept null to clear them; null for category, funding_type,
 * fiscal_year, title or sort_order is a 400.
 *
 * Changing category, fiscal_year or funding_type moves the project to another table; it
 * goes to the end of that table unless sort_order is sent too.
 */
export class UpdateRdieProjectDto extends PartialType(
  OmitType(CreateRdieProjectDto, ['report_id'] as const),
) {}

/** Query string for GET /upr/rdie-projects. Filters narrow the list to one table. */
export class QueryRdieProjectDto extends ReportSectionQueryDto {
  @ApiPropertyOptional({ enum: RdieCategory })
  @IsOptional()
  @IsEnum(RdieCategory)
  category?: RdieCategory;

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
 * Body for PUT /upr/rdie-projects/reorder. Reorders one table: ids must list every live
 * project of that report, category, fiscal year and funding type exactly once.
 */
export class ReorderRdieProjectsDto extends ReorderReportSectionDto {
  @ApiProperty({ enum: RdieCategory })
  @IsEnum(RdieCategory)
  category!: RdieCategory;

  @ApiProperty({ example: 2026 })
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2100)
  fiscal_year!: number;

  @ApiProperty({ enum: UprFundingType })
  @IsEnum(UprFundingType)
  funding_type!: UprFundingType;
}

/** Body for PATCH /upr/rdie-projects/:id/move. Moves within the project's own table. */
export class MoveRdieProjectDto extends MoveReportSectionDto {}

/** One Annex A project in the API response. */
export class RdieProjectResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid', description: 'The UPR report it belongs to' })
  report_id!: string;

  @ApiProperty({ enum: RdieCategory })
  category!: RdieCategory;

  @ApiProperty({ enum: UprFundingType })
  funding_type!: UprFundingType;

  @ApiProperty()
  fiscal_year!: number;

  @ApiProperty()
  title!: string;

  @ApiPropertyOptional({ type: String, example: '1500000.00', nullable: true })
  total_cost!: string | null;

  @ApiPropertyOptional({ nullable: true })
  funding_source!: string | null;

  @ApiPropertyOptional({ nullable: true })
  proponent!: string | null;

  @ApiPropertyOptional({ format: 'date', nullable: true })
  date_started!: string | null;

  @ApiPropertyOptional({ format: 'date', nullable: true })
  target_completion!: string | null;

  @ApiPropertyOptional({ type: String, example: '75.00', nullable: true })
  status_target_pct!: string | null;

  @ApiPropertyOptional({ type: String, example: '60.50', nullable: true })
  status_actual_pct!: string | null;

  @ApiPropertyOptional({ format: 'date', nullable: true })
  status_as_of!: string | null;

  @ApiPropertyOptional({ nullable: true })
  major_accomplishments!: string | null;

  @ApiPropertyOptional({ nullable: true })
  remarks!: string | null;

  @ApiPropertyOptional({ nullable: true })
  mov_link!: string | null;

  @ApiProperty()
  sort_order!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updated_at!: Date;

  /** report_id is read from the foreign key, so the report does not need to be loaded. */
  static fromEntity(project: UprRdieProject): RdieProjectResponseDto {
    return {
      id: project.id,
      report_id: project.report.id,
      category: project.category,
      funding_type: project.funding_type,
      fiscal_year: project.fiscal_year,
      title: project.title,
      total_cost: toFixed2(project.total_cost),
      funding_source: project.funding_source ?? null,
      proponent: project.proponent ?? null,
      date_started: toDateOnly(project.date_started),
      target_completion: toDateOnly(project.target_completion),
      status_target_pct: toFixed2(project.status_target_pct),
      status_actual_pct: toFixed2(project.status_actual_pct),
      status_as_of: toDateOnly(project.status_as_of),
      major_accomplishments: project.major_accomplishments ?? null,
      remarks: project.remarks ?? null,
      mov_link: project.mov_link ?? null,
      sort_order: project.sort_order,
      created_at: project.created_at,
      updated_at: project.updated_at,
    };
  }
}

/**
 * Decimals read from Postgres already have two places ("1500.00"); a value just written
 * through the ORM is still what the client sent ("1500"). Pad it so both look the same.
 * Done on the string, not via Number, so large amounts keep every digit.
 */
function toFixed2(value?: string | null): string | null {
  if (value === undefined || value === null) return null;
  const [whole, fraction = ''] = String(value).split('.');
  return `${whole}.${fraction.padEnd(2, '0').slice(0, 2)}`;
}

/** Date columns may come back as a Date or a YYYY-MM-DD string; always return the string. */
function toDateOnly(value?: string | Date | null): string | null {
  if (value === undefined || value === null) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return value.slice(0, 10);
}
