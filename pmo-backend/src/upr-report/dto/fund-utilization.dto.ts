import {
  ApiProperty,
  ApiPropertyOptional,
  OmitType,
  PartialType,
} from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Min,
} from 'class-validator';
import { UprFundUtilizationSection } from '../enums';
import {
  MoveReportSectionDto,
  ReorderReportSectionDto,
  ReportSectionQueryDto,
} from './report-section.dto';
import { AMOUNT_REGEX, toDecimalString, trim } from './annex-fields';

const amountMessage = (field: string) =>
  `${field} must be a non-negative amount with at most 13 digits and 2 decimals`;

/**
 * Body for POST /upr/fund-utilizations.
 *
 * name is required for every section except BRF, and must be empty for BRF (D.4 is a
 * single unnamed row per report; a second one is a 409).
 */
export class CreateFundUtilizationDto {
  @ApiProperty({ format: 'uuid', description: 'The UPR report to add it to' })
  @IsUUID()
  report_id!: string;

  @ApiProperty({
    enum: UprFundUtilizationSection,
    description:
      'RAF_PROGRAM (D.2 Programs), LFP (D.2 Locally Funded Projects), IGF_PROGRAM (D.3), BRF (D.4, one row per report), EFP (D.6 Externally Funded Projects)',
  })
  @IsEnum(UprFundUtilizationSection)
  section!: UprFundUtilizationSection;

  @ApiPropertyOptional({
    nullable: true,
    description:
      'Program, LFP or project name. Required except for BRF, where it must be empty.',
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  name?: string | null;

  @ApiPropertyOptional({
    type: String,
    example: '5000000.00',
    nullable: true,
    description: 'Allotment. For BRF this is the Approved Budget.',
  })
  @IsOptional()
  @Transform(toDecimalString)
  @Matches(AMOUNT_REGEX, { message: amountMessage('allotment') })
  allotment?: string | null;

  @ApiPropertyOptional({ type: String, example: '4000000.00', nullable: true })
  @IsOptional()
  @Transform(toDecimalString)
  @Matches(AMOUNT_REGEX, { message: amountMessage('target') })
  target?: string | null;

  @ApiPropertyOptional({ type: String, example: '3200000.00', nullable: true })
  @IsOptional()
  @Transform(toDecimalString)
  @Matches(AMOUNT_REGEX, { message: amountMessage('obligation') })
  obligation?: string | null;

  @ApiPropertyOptional({ type: String, example: '2400000.00', nullable: true })
  @IsOptional()
  @Transform(toDecimalString)
  @Matches(AMOUNT_REGEX, { message: amountMessage('disbursement') })
  disbursement?: string | null;

  @ApiPropertyOptional({
    minimum: 1,
    description: 'Position within its section. Defaults to the end.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  sort_order?: number;
}

/**
 * Body for PUT /upr/fund-utilizations/:id. Every create field except report_id and
 * section (a row cannot change section), all optional. Amounts accept null to clear
 * them; name accepts null only on the BRF row.
 */
export class UpdateFundUtilizationDto extends PartialType(
  OmitType(CreateFundUtilizationDto, ['report_id', 'section'] as const),
) {}

/** Query string for GET /upr/fund-utilizations. */
export class QueryFundUtilizationDto extends ReportSectionQueryDto {
  @ApiPropertyOptional({
    enum: UprFundUtilizationSection,
    description: 'Return only this section',
  })
  @IsOptional()
  @IsEnum(UprFundUtilizationSection)
  section?: UprFundUtilizationSection;
}

/**
 * Body for PUT /upr/fund-utilizations/reorder. ids must list every live row of that
 * report and section exactly once.
 */
export class ReorderFundUtilizationsDto extends ReorderReportSectionDto {
  @ApiProperty({ enum: UprFundUtilizationSection })
  @IsEnum(UprFundUtilizationSection)
  section!: UprFundUtilizationSection;
}

/** Body for PATCH /upr/fund-utilizations/:id/move. Moves within the row's section. */
export class MoveFundUtilizationDto extends MoveReportSectionDto {}

/** The figures of a row or of a section's TOTAL, with the computed percentages. */
export class FundUtilizationFiguresDto {
  @ApiPropertyOptional({ type: String, example: '5000000.00', nullable: true })
  allotment!: string | null;

  @ApiPropertyOptional({ type: String, example: '4000000.00', nullable: true })
  target!: string | null;

  @ApiPropertyOptional({ type: String, example: '3200000.00', nullable: true })
  obligation!: string | null;

  @ApiPropertyOptional({
    type: String,
    example: '80.00',
    nullable: true,
    description: '% Utilization per Target: obligation / target',
  })
  utilization_per_target!: string | null;

  @ApiPropertyOptional({
    type: String,
    example: '64.00',
    nullable: true,
    description: '% Utilization per Approved Budget: obligation / allotment',
  })
  utilization_per_approved_budget!: string | null;

  @ApiPropertyOptional({ type: String, example: '2400000.00', nullable: true })
  disbursement!: string | null;

  @ApiPropertyOptional({
    type: String,
    example: '75.00',
    nullable: true,
    description:
      'Disbursement Rate (D.4: % of Disbursement): disbursement / obligation',
  })
  disbursement_rate!: string | null;
}

/** One row in the API response. */
export class FundUtilizationResponseDto extends FundUtilizationFiguresDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid', description: 'The UPR report it belongs to' })
  report_id!: string;

  @ApiProperty({ enum: UprFundUtilizationSection })
  section!: UprFundUtilizationSection;

  @ApiPropertyOptional({ nullable: true })
  name!: string | null;

  @ApiProperty()
  sort_order!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updated_at!: Date;
}

/** One section's table: its rows in order and the TOTAL row. */
export class FundUtilizationSectionDto {
  @ApiProperty({ enum: UprFundUtilizationSection })
  section!: UprFundUtilizationSection;

  @ApiProperty({ type: [FundUtilizationResponseDto] })
  rows!: FundUtilizationResponseDto[];

  @ApiProperty({
    type: FundUtilizationFiguresDto,
    description:
      'Sums of the rows (null when no row has the amount); percentages computed from the sums',
  })
  total!: FundUtilizationFiguresDto;
}

/** Response of GET /upr/fund-utilizations. */
export class FundUtilizationListResponseDto {
  @ApiProperty({ format: 'uuid' })
  report_id!: string;

  @ApiProperty({
    type: [FundUtilizationSectionDto],
    description:
      'Every section in form order (RAF_PROGRAM, LFP, IGF_PROGRAM, BRF, EFP), even empty ones; only the requested one when section is given',
  })
  sections!: FundUtilizationSectionDto[];
}
