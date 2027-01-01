import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsEnum,
  IsOptional,
  IsUUID,
  Matches,
  ValidateNested,
} from 'class-validator';
import { UprExpenseClass, UprFund } from '../enums';
import { ReportSectionQueryDto } from './report-section.dto';
import { AMOUNT_REGEX, toDecimalString } from './annex-fields';

const amountMessage = (field: string) =>
  `${field} must be a non-negative amount with at most 13 digits and 2 decimals`;

/** Query string for GET /upr/financial-summaries. */
export class QueryFinancialSummaryDto extends ReportSectionQueryDto {}

/**
 * One cell of the D.1 grid in PUT /upr/financial-summaries. Amounts left out are kept as
 * they are; null clears them.
 */
export class FinancialSummaryCellDto {
  @ApiProperty({ enum: UprFund })
  @IsEnum(UprFund)
  fund!: UprFund;

  @ApiProperty({ enum: UprExpenseClass })
  @IsEnum(UprExpenseClass)
  expense_class!: UprExpenseClass;

  @ApiPropertyOptional({ type: String, example: '12500000.00', nullable: true })
  @IsOptional()
  @Transform(toDecimalString)
  @Matches(AMOUNT_REGEX, { message: amountMessage('allocation') })
  allocation?: string | null;

  @ApiPropertyOptional({ type: String, example: '9800000.00', nullable: true })
  @IsOptional()
  @Transform(toDecimalString)
  @Matches(AMOUNT_REGEX, { message: amountMessage('obligation') })
  obligation?: string | null;

  @ApiPropertyOptional({ type: String, example: '7350000.00', nullable: true })
  @IsOptional()
  @Transform(toDecimalString)
  @Matches(AMOUNT_REGEX, { message: amountMessage('disbursement') })
  disbursement?: string | null;
}

/**
 * Body for PUT /upr/financial-summaries. Saves any number of D.1 cells at once; each
 * fund + expense_class may appear only once. Cells not listed are left unchanged.
 */
export class UpsertFinancialSummaryDto {
  @ApiProperty({ format: 'uuid', description: 'The UPR report' })
  @IsUUID()
  report_id!: string;

  @ApiProperty({ type: [FinancialSummaryCellDto] })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(9)
  @ValidateNested({ each: true })
  @Type(() => FinancialSummaryCellDto)
  cells!: FinancialSummaryCellDto[];
}

/** One row of a fund's block: an expense class, or the fund's Grand Total. */
export class FinancialSummaryRowDto {
  @ApiPropertyOptional({ type: String, example: '12500000.00', nullable: true })
  allocation!: string | null;

  @ApiPropertyOptional({ type: String, example: '9800000.00', nullable: true })
  obligation!: string | null;

  @ApiPropertyOptional({
    type: String,
    example: '78.40',
    nullable: true,
    description:
      'Budget Utilization Rate in percent: obligation / allocation. Null when either is missing or allocation is 0.',
  })
  budget_utilization_rate!: string | null;

  @ApiPropertyOptional({ type: String, example: '7350000.00', nullable: true })
  disbursement!: string | null;

  @ApiPropertyOptional({
    type: String,
    example: '75.00',
    nullable: true,
    description:
      'Disbursement Rate in percent: disbursement / obligation. Null when either is missing or obligation is 0.',
  })
  disbursement_rate!: string | null;
}

/** An expense class row of a fund's block. */
export class FinancialSummaryClassRowDto extends FinancialSummaryRowDto {
  @ApiProperty({ enum: UprExpenseClass })
  expense_class!: UprExpenseClass;
}

/** One fund's block: PS, MOOE and Capital Outlay, then the Grand Total. */
export class FinancialSummaryFundDto {
  @ApiProperty({ enum: UprFund })
  fund!: UprFund;

  @ApiProperty({
    type: [FinancialSummaryClassRowDto],
    description:
      'Always PS, MOOE, CO in that order; unsaved cells have null amounts',
  })
  rows!: FinancialSummaryClassRowDto[];

  @ApiProperty({
    type: FinancialSummaryRowDto,
    description:
      'Sum of the rows. An amount is null only when no row has it; rates are computed from the sums.',
  })
  grand_total!: FinancialSummaryRowDto;
}

/** The whole D.1 table of a report. */
export class FinancialSummaryResponseDto {
  @ApiProperty({ format: 'uuid' })
  report_id!: string;

  @ApiProperty({
    type: [FinancialSummaryFundDto],
    description: 'Always RAF, IGF, BRF in that order',
  })
  funds!: FinancialSummaryFundDto[];
}
