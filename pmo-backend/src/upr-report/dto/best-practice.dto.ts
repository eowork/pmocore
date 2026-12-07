import {
  ApiProperty,
  ApiPropertyOptional,
  OmitType,
  PartialType,
} from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';
import type { UprBestPractices } from '../../database/entities/upr-best-practices.entity';
import {
  MoveReportSectionDto,
  ReorderReportSectionDto,
  ReportSectionQueryDto,
} from './report-section.dto';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** Body for POST /upr/best-practices. */
export class CreateBestPracticeDto {
  @ApiProperty({ format: 'uuid', description: 'The UPR report to add it to' })
  @IsUUID()
  report_id!: string;

  @ApiProperty()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  description!: string;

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
 * Body for PUT /upr/best-practices/:id. Every create field except report_id (a best practice
 * cannot move to another report), all optional. null is a 400: both columns are NOT NULL.
 */
export class UpdateBestPracticeDto extends PartialType(
  OmitType(CreateBestPracticeDto, ['report_id'] as const),
) {}

/** Query string for GET /upr/best-practices. */
export class QueryBestPracticeDto extends ReportSectionQueryDto {}

/** Body for PUT /upr/best-practices/reorder. */
export class ReorderBestPracticesDto extends ReorderReportSectionDto {}

/** Body for PATCH /upr/best-practices/:id/move. */
export class MoveBestPracticeDto extends MoveReportSectionDto {}

/** One best practice in the API response. */
export class BestPracticeResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid', description: 'The UPR report it belongs to' })
  report_id!: string;

  @ApiProperty()
  description!: string;

  @ApiProperty()
  sort_order!: number;

  /** report_id is read from the foreign key, so the report does not need to be loaded. */
  static fromEntity(practice: UprBestPractices): BestPracticeResponseDto {
    return {
      id: practice.id,
      report_id: practice.report.id,
      description: practice.description,
      sort_order: practice.sort_order,
    };
  }
}
