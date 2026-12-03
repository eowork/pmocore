import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { wrap } from '@mikro-orm/core';
import type { UPRReport } from '../../database/entities/upr-report.entity';
import { UprStatus } from '../enums';

/** The account that created the report. Only public fields; never the whole User row. */
export class UprReportCreatedByDto {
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

  @ApiProperty({ type: UprReportCreatedByDto })
  created_by!: UprReportCreatedByDto;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Printed name of the preparer',
  })
  prepared_by!: string | null;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Printed name of the approver',
  })
  approved_by!: string | null;

  @ApiProperty()
  created_at!: Date;

  @ApiPropertyOptional({ nullable: true })
  updated_at!: Date | null;

  /**
   * Maps an entity to the response shape.
   *
   * created_by is populated by the repository. If the user row could not be loaded (for
   * example it was soft-deleted and filtered out), only its id is returned.
   */
  static fromEntity(report: UPRReport): UprReportResponseDto {
    const user = report.created_by;
    const userLoaded = !!user && wrap(user).isInitialized();

    return {
      id: report.id,
      office_name: report.office_name,
      fiscal_year: report.fiscal_year,
      quarter: report.quarter,
      unit_office_profile: report.unit_office_profile,
      quality_objective: report.quality_objective,
      status: report.status,
      created_by: {
        id: user?.id,
        first_name: userLoaded ? user.firstName : undefined,
        last_name: userLoaded ? user.lastName : undefined,
        email: userLoaded ? user.email : undefined,
      },
      prepared_by: report.prepared_by ?? null,
      approved_by: report.approved_by ?? null,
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
