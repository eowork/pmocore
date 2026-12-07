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
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';
import type { UprChallengesOpportunities } from '../../database/entities';
import { ChallengeOpportunityType } from '../enums';
import {
  MoveReportSectionDto,
  ReorderReportSectionDto,
  ReportSectionQueryDto,
} from './report-section.dto';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** Body for POST /upr/challenges-opportunities. */
export class CreateChallengeOpportunityDto {
  @ApiProperty({ format: 'uuid', description: 'The UPR report to add it to' })
  @IsUUID()
  report_id!: string;

  @ApiProperty({ enum: ChallengeOpportunityType })
  @IsEnum(ChallengeOpportunityType)
  item_type!: ChallengeOpportunityType;

  @ApiProperty()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  description!: string;

  @ApiPropertyOptional({
    minimum: 1,
    description:
      'Defaults to the end of its list (challenges or opportunities)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  sort_order?: number;
}

/**
 * Body for PUT /upr/challenges-opportunities/:id. Every create field except report_id, all
 * optional. Changing item_type moves the row to the other list, at its end unless
 * sort_order is also sent. null is a 400: every column is NOT NULL.
 */
export class UpdateChallengeOpportunityDto extends PartialType(
  OmitType(CreateChallengeOpportunityDto, ['report_id'] as const),
) {}

/** Query string for GET /upr/challenges-opportunities. */
export class QueryChallengeOpportunityDto extends ReportSectionQueryDto {
  @ApiPropertyOptional({
    enum: ChallengeOpportunityType,
    description: 'Only this list; both when omitted',
  })
  @IsOptional()
  @IsEnum(ChallengeOpportunityType)
  item_type?: ChallengeOpportunityType;
}

/**
 * Body for PUT /upr/challenges-opportunities/reorder. Reorders one list: ids must be every
 * live row of that report and item_type, exactly once.
 */
export class ReorderChallengesOpportunitiesDto extends ReorderReportSectionDto {
  @ApiProperty({ enum: ChallengeOpportunityType })
  @IsEnum(ChallengeOpportunityType)
  item_type!: ChallengeOpportunityType;
}

/** Body for PATCH /upr/challenges-opportunities/:id/move. Moves within its own list. */
export class MoveChallengeOpportunityDto extends MoveReportSectionDto {}

/** One challenge or opportunity in the API response. */
export class ChallengeOpportunityResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid', description: 'The UPR report it belongs to' })
  report_id!: string;

  @ApiProperty({ enum: ChallengeOpportunityType })
  item_type!: ChallengeOpportunityType;

  @ApiProperty()
  description!: string;

  @ApiProperty({ description: 'Position within its own list' })
  sort_order!: number;

  /** report_id is read from the foreign key, so the report does not need to be loaded. */
  static fromEntity(
    item: UprChallengesOpportunities,
  ): ChallengeOpportunityResponseDto {
    return {
      id: item.id,
      report_id: item.report.id,
      item_type: item.item_type,
      description: item.description,
      sort_order: item.sort_order,
    };
  }
}
