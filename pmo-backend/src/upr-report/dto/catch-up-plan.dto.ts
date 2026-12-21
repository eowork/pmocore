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
  Max,
  Min,
} from 'class-validator';
import { UprAppropriationType } from '../enums';
import {
  MoveReportSectionDto,
  ReorderReportSectionDto,
  ReportSectionQueryDto,
} from './report-section.dto';
import { AMOUNT_REGEX, toDecimalString, trim } from './annex-fields';

const amountMessage = (field: string) =>
  `${field} must be a non-negative amount with at most 13 digits and 2 decimals`;

/** Shared decorators for the nine PS/MOOE/CO amount fields. */
function Amount(field: string, description: string) {
  return function (target: object, propertyKey: string) {
    ApiPropertyOptional({
      type: String,
      example: '1000000.00',
      nullable: true,
      description,
    })(target, propertyKey);
    IsOptional()(target, propertyKey);
    Transform(toDecimalString)(target, propertyKey);
    Matches(AMOUNT_REGEX, { message: amountMessage(field) })(
      target,
      propertyKey,
    );
  };
}

/** Shared decorators for the four narrative columns. */
function Narrative(description: string) {
  return function (target: object, propertyKey: string) {
    ApiPropertyOptional({ nullable: true, description })(target, propertyKey);
    IsOptional()(target, propertyKey);
    Transform(trim)(target, propertyKey);
    IsString()(target, propertyKey);
  };
}

/** Body for POST /upr/catch-up-plans. */
export class CreateCatchUpPlanDto {
  @ApiProperty({ format: 'uuid', description: 'The UPR report to add it to' })
  @IsUUID()
  report_id!: string;

  @ApiProperty({
    enum: UprAppropriationType,
    description: 'Current Appropriations or Continuing Appropriations',
  })
  @IsEnum(UprAppropriationType)
  appropriation_type!: UprAppropriationType;

  @ApiProperty({
    example: 2026,
    description: 'The "FY 202__" the appropriation belongs to',
  })
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2100)
  fiscal_year!: number;

  @Amount('appropriation_ps', 'Appropriations: PS')
  appropriation_ps?: string | null;

  @Amount('appropriation_mooe', 'Appropriations: MOOE')
  appropriation_mooe?: string | null;

  @Amount('appropriation_co', 'Appropriations: CO')
  appropriation_co?: string | null;

  @Amount('allotment_ps', 'Allotment: PS')
  allotment_ps?: string | null;

  @Amount('allotment_mooe', 'Allotment: MOOE')
  allotment_mooe?: string | null;

  @Amount('allotment_co', 'Allotment: CO')
  allotment_co?: string | null;

  @Amount('unreleased_ps', 'Unreleased: PS. Entered, not computed.')
  unreleased_ps?: string | null;

  @Amount('unreleased_mooe', 'Unreleased: MOOE. Entered, not computed.')
  unreleased_mooe?: string | null;

  @Amount('unreleased_co', 'Unreleased: CO. Entered, not computed.')
  unreleased_co?: string | null;

  @Narrative('Reason(s) for underspending')
  reasons_underspending?: string | null;

  @Narrative('Catch up plans')
  catch_up_plans?: string | null;

  @Narrative('Facilitating factors')
  facilitating_factors?: string | null;

  @Narrative('Ways forward')
  ways_forward?: string | null;

  @ApiPropertyOptional({
    minimum: 1,
    description:
      'Position within its appropriation group. Defaults to the end.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  sort_order?: number;
}

/**
 * Body for PUT /upr/catch-up-plans/:id. Every create field except report_id, all
 * optional. Amounts and narratives accept null to clear them; null for
 * appropriation_type, fiscal_year or sort_order is a 400. Changing appropriation_type
 * moves the row to the end of the other group unless sort_order is sent too.
 */
export class UpdateCatchUpPlanDto extends PartialType(
  OmitType(CreateCatchUpPlanDto, ['report_id'] as const),
) {}

/** Query string for GET /upr/catch-up-plans. */
export class QueryCatchUpPlanDto extends ReportSectionQueryDto {}

/**
 * Body for PUT /upr/catch-up-plans/reorder. ids must list every live row of that report
 * and appropriation group exactly once.
 */
export class ReorderCatchUpPlansDto extends ReorderReportSectionDto {
  @ApiProperty({ enum: UprAppropriationType })
  @IsEnum(UprAppropriationType)
  appropriation_type!: UprAppropriationType;
}

/** Body for PATCH /upr/catch-up-plans/:id/move. Moves within the row's group. */
export class MoveCatchUpPlanDto extends MoveReportSectionDto {}

/** PS, MOOE, CO and their TOTAL for one of Appropriations, Allotment or Unreleased. */
export class CatchUpPlanAmountsDto {
  @ApiPropertyOptional({ type: String, nullable: true })
  ps!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  mooe!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  co!: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'PS + MOOE + CO. Null only when all three are empty.',
  })
  total!: string | null;
}

/** One D.5 row in the API response. */
export class CatchUpPlanResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid', description: 'The UPR report it belongs to' })
  report_id!: string;

  @ApiProperty({ enum: UprAppropriationType })
  appropriation_type!: UprAppropriationType;

  @ApiProperty()
  fiscal_year!: number;

  @ApiProperty({ type: CatchUpPlanAmountsDto })
  appropriations!: CatchUpPlanAmountsDto;

  @ApiProperty({ type: CatchUpPlanAmountsDto })
  allotment!: CatchUpPlanAmountsDto;

  @ApiProperty({ type: CatchUpPlanAmountsDto })
  unreleased!: CatchUpPlanAmountsDto;

  @ApiPropertyOptional({ nullable: true })
  reasons_underspending!: string | null;

  @ApiPropertyOptional({ nullable: true })
  catch_up_plans!: string | null;

  @ApiPropertyOptional({ nullable: true })
  facilitating_factors!: string | null;

  @ApiPropertyOptional({ nullable: true })
  ways_forward!: string | null;

  @ApiProperty()
  sort_order!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updated_at!: Date;
}

/** One appropriation group of the D.5 table. */
export class CatchUpPlanGroupDto {
  @ApiProperty({ enum: UprAppropriationType })
  appropriation_type!: UprAppropriationType;

  @ApiProperty({ type: [CatchUpPlanResponseDto] })
  rows!: CatchUpPlanResponseDto[];
}

/** Response of GET /upr/catch-up-plans. */
export class CatchUpPlanListResponseDto {
  @ApiProperty({ format: 'uuid' })
  report_id!: string;

  @ApiProperty({
    type: [CatchUpPlanGroupDto],
    description: 'Always CURRENT then CONTINUING, even when empty',
  })
  groups!: CatchUpPlanGroupDto[];
}
