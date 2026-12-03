import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { wrap } from '@mikro-orm/core';
import type { UPRReport } from '../../database/entities/upr-report.entity';
import type { User } from '../../database/entities/user.entity';
import { UprStatus } from '../enums';

/**
 * A user linked to a report (creator, preparer or approver). Only public fields; never the
 * whole User row.
 */
export class UprReportUserDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiPropertyOptional()
  first_name?: string;

  @ApiPropertyOptional()
  last_name?: string;

  @ApiPropertyOptional()
  email?: string;

  /**
   * If the user row was not loaded (not populated, or soft-deleted and filtered out), only
   * its id is returned.
   */
  static fromUser(user: User): UprReportUserDto {
    const loaded = wrap(user).isInitialized();
    return {
      id: user.id,
      first_name: loaded ? user.firstName : undefined,
      last_name: loaded ? user.lastName : undefined,
      email: loaded ? user.email : undefined,
    };
  }
}

/** One UPR report row in the API response. */
export class UprReportResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  office_name!: string;

  @ApiProperty()
  fiscal_year!: number;

  @ApiProperty({ minimum: 1, maximum: 4 })
  quarter!: number;

  @ApiProperty()
  unit_office_profile!: string;

  @ApiProperty()
  quality_objective!: string;

  @ApiProperty({ enum: UprStatus })
  status!: UprStatus;

  @ApiProperty({
    type: UprReportUserDto,
    description: 'The account that created (owns) the report',
  })
  created_by!: UprReportUserDto;

  @ApiProperty({ type: UprReportUserDto, description: 'The preparer' })
  prepared_by!: UprReportUserDto;

  @ApiPropertyOptional({
    type: UprReportUserDto,
    nullable: true,
    description: 'The user who approves the report; null if none is assigned',
  })
  approved_by!: UprReportUserDto | null;

  @ApiProperty()
  created_at!: Date;

  @ApiPropertyOptional({ nullable: true })
  updated_at!: Date | null;

  /**
   * Maps an entity to the response shape.
   *
   * Users that were not populated come back with their id only (see
   * UprReportUserDto.fromUser).
   */
  static fromEntity(report: UPRReport): UprReportResponseDto {
    return {
      id: report.id,
      office_name: report.office_name,
      fiscal_year: report.fiscal_year,
      quarter: report.quarter,
      unit_office_profile: report.unit_office_profile,
      quality_objective: report.quality_objective,
      status: report.status,
      created_by: UprReportUserDto.fromUser(report.created_by),
      prepared_by: UprReportUserDto.fromUser(report.prepared_by),
      approved_by: report.approved_by
        ? UprReportUserDto.fromUser(report.approved_by)
        : null,
      created_at: report.created_at,
      updated_at: report.updated_at ?? null,
    };
  }
}

class PaginationMetaDto {
  @ApiProperty()
  total!: number;

  @ApiProperty()
  page!: number;

  @ApiProperty()
  limit!: number;

  @ApiProperty()
  totalPages!: number;
}

/** Swagger shape of PaginatedResponse<UprReportResponseDto>. */
export class UprReportListResponseDto {
  @ApiProperty({ type: [UprReportResponseDto] })
  data!: UprReportResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta!: PaginationMetaDto;
}
