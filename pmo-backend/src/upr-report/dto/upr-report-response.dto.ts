import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { wrap } from '@mikro-orm/core';
import type { UPRReport } from '../../database/entities/upr-report.entity';
import { UprStatus } from '../enums';

/** The preparer as the list shows it. Only public fields; never the whole User row. */
export class UprReportPreparedByDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiPropertyOptional()
  first_name?: string;

  @ApiPropertyOptional()
  last_name?: string;

  @ApiPropertyOptional()
  email?: string;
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

  @ApiProperty({ type: UprReportPreparedByDto })
  prepared_by!: UprReportPreparedByDto;

  @ApiProperty()
  created_at!: Date;

  @ApiPropertyOptional({ nullable: true })
  updated_at!: Date | null;

  /**
   * Maps an entity to the response shape.
   *
   * prepared_by is populated by the repository. If the user row could not be loaded (for
   * example it was soft-deleted and filtered out), only its id is returned.
   */
  static fromEntity(report: UPRReport): UprReportResponseDto {
    const user = report.prepared_by;
    const userLoaded = !!user && wrap(user).isInitialized();

    return {
      id: report.id,
      office_name: report.office_name,
      fiscal_year: report.fiscal_year,
      quarter: report.quarter,
      unit_office_profile: report.unit_office_profile,
      quality_objective: report.quality_objective,
      status: report.status,
      prepared_by: {
        id: user?.id,
        first_name: userLoaded ? user.firstName : undefined,
        last_name: userLoaded ? user.lastName : undefined,
        email: userLoaded ? user.email : undefined,
      },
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
