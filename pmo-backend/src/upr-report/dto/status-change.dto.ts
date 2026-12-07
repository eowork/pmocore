import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { wrap } from '@mikro-orm/core';
import type { UprReportStatusHistory } from '../../database/entities/upr-report-status-history.entity';
import { UprStatus } from '../enums';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** Body for submit, start-review and approve. Remarks are optional. */
export class StatusChangeDto {
  @ApiPropertyOptional({ maxLength: 2000, description: 'Optional note' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  remarks?: string;
}

/** Body for return. The preparer needs to know what to fix, so remarks are required. */
export class ReturnUprReportDto {
  @ApiProperty({ maxLength: 2000, description: 'What the preparer must fix' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  remarks!: string;
}

/** The user who made a status change, as the history shows them. */
export class StatusChangedByDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiPropertyOptional()
  first_name?: string;

  @ApiPropertyOptional()
  last_name?: string;
}

/** One entry of a report's status history. */
export class UprReportStatusHistoryResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiPropertyOptional({
    enum: UprStatus,
    nullable: true,
    description: 'null for the creation entry',
  })
  from_status!: UprStatus | null;

  @ApiProperty({ enum: UprStatus })
  to_status!: UprStatus;

  @ApiProperty({ type: StatusChangedByDto })
  changed_by!: StatusChangedByDto;

  @ApiPropertyOptional({ nullable: true })
  remarks!: string | null;

  @ApiProperty()
  created_at!: Date;

  /** changed_by falls back to its id if the user row was not loaded. */
  static fromEntity(
    entry: UprReportStatusHistory,
  ): UprReportStatusHistoryResponseDto {
    const user = entry.changed_by;
    const loaded = !!user && wrap(user).isInitialized();

    return {
      id: entry.id,
      from_status: entry.from_status ?? null,
      to_status: entry.to_status,
      changed_by: {
        id: user?.id,
        first_name: loaded ? user.firstName : undefined,
        last_name: loaded ? user.lastName : undefined,
      },
      remarks: entry.remarks ?? null,
      created_at: entry.created_at,
    };
  }
}
