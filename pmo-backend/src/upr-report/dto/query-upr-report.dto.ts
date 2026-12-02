import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationDto } from '../../common/dto';
import { UprStatus } from '../enums';

// Columns the list can be sorted by. Kept here so the DTO rejects anything else with a 400
// instead of the repository silently ignoring it.
export const UPR_REPORT_SORTABLE = [
  'created_at',
  'updated_at',
  'office_name',
  'fiscal_year',
  'quarter',
  'status',
] as const;

export type UprReportSortField = (typeof UPR_REPORT_SORTABLE)[number];

/**
 * Query string for GET /upr-report.
 *
 * page, limit and order come from PaginationDto. Every filter is optional; filters that are
 * given are combined with AND.
 */
export class QueryUprReportDto extends PaginationDto {
  @ApiPropertyOptional({ enum: UPR_REPORT_SORTABLE, default: 'created_at' })
  @IsOptional()
  @IsIn(UPR_REPORT_SORTABLE)
  sort?: UprReportSortField = 'created_at';

  @ApiPropertyOptional({ enum: UprStatus })
  @IsOptional()
  @IsEnum(UprStatus)
  status?: UprStatus;

  @ApiPropertyOptional({ example: 2026 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  fiscal_year?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 4 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(4)
  quarter?: number;

  @ApiPropertyOptional({ description: 'Case-insensitive partial match' })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  office_name?: string;
}
