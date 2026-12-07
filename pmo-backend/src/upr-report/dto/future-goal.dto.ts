import {
  ApiProperty,
  ApiPropertyOptional,
  OmitType,
  PartialType,
} from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Min,
} from 'class-validator';
import type { UprFutureGoal } from '../../database/entities/upr-future-goal.entity';
import {
  MoveReportSectionDto,
  ReorderReportSectionDto,
  ReportSectionQueryDto,
} from './report-section.dto';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

// Trims each outcome; non-arrays pass through so @IsArray reports them.
const trimEach = ({ value }: { value: unknown }) =>
  Array.isArray(value)
    ? value.map((item) => (typeof item === 'string' ? item.trim() : item))
    : value;

/** Body for POST /upr/future-goals. */
export class CreateFutureGoalDto {
  @ApiProperty({ format: 'uuid', description: 'The UPR report to add it to' })
  @IsUUID()
  report_id!: string;

  @ApiProperty({ description: 'The planned initiative' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  initiative!: string;

  // The column is a Postgres date, so only a calendar date is accepted, not a timestamp.
  @ApiPropertyOptional({
    format: 'date',
    example: '2026-12-31',
    nullable: true,
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'target_date_of_completion must be a date in YYYY-MM-DD format',
  })
  @IsDateString({ strict: true })
  target_date_of_completion?: string | null;

  @ApiPropertyOptional({
    type: [String],
    description: 'Expected outcomes. Defaults to an empty list.',
  })
  @IsOptional()
  @Transform(trimEach)
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  outcomes?: string[];

  @ApiPropertyOptional({
    minimum: 1,
    description: "Defaults to the end of the report's list",
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  sort_order?: number;
}

/**
 * Body for PUT /upr/future-goals/:id. Every create field except report_id, all optional.
 * target_date_of_completion accepts null to clear it; send outcomes: [] to clear outcomes.
 * null for any other field is a 400.
 */
export class UpdateFutureGoalDto extends PartialType(
  OmitType(CreateFutureGoalDto, ['report_id'] as const),
) {}

/** Query string for GET /upr/future-goals. */
export class QueryFutureGoalDto extends ReportSectionQueryDto {}

/** Body for PUT /upr/future-goals/reorder. */
export class ReorderFutureGoalsDto extends ReorderReportSectionDto {}

/** Body for PATCH /upr/future-goals/:id/move. */
export class MoveFutureGoalDto extends MoveReportSectionDto {}

/** One future goal in the API response. */
export class FutureGoalResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid', description: 'The UPR report it belongs to' })
  report_id!: string;

  @ApiProperty()
  initiative!: string;

  @ApiPropertyOptional({ format: 'date', nullable: true })
  target_date_of_completion!: string | null;

  @ApiProperty({ type: [String] })
  outcomes!: string[];

  @ApiProperty()
  sort_order!: number;

  /** report_id is read from the foreign key, so the report does not need to be loaded. */
  static fromEntity(goal: UprFutureGoal): FutureGoalResponseDto {
    return {
      id: goal.id,
      report_id: goal.report.id,
      initiative: goal.initiative,
      target_date_of_completion: goal.target_date_of_completion ?? null,
      outcomes: goal.outcomes ?? [],
      sort_order: goal.sort_order,
    };
  }
}
