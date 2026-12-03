import { ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

// Trims text so "  ICT Office " and "ICT Office" are the same office for the
// one-report-per-office-per-quarter rule.
const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/**
 * Body for POST /upr-report.
 *
 * Only the report header. status always starts as DRAFT and created_by is the signed-in
 * user, so neither is accepted from the client.
 *
 * prepared_by and approved_by are user ids. The preparer can see the report; the approver is
 * the one allowed to approve it. Both must be existing, active users, and the approver must
 * be a different user from the preparer and from the creator (no self-approval).
 */
export class CreateUprReportDto {
  @ApiProperty({ maxLength: 150, example: 'Project Management Office' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  office_name!: string;

  @ApiProperty({ example: 2026 })
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2100)
  fiscal_year!: number;

  @ApiProperty({ minimum: 1, maximum: 4, example: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1, { message: 'Quarter must be between 1 and 4' })
  @Max(4, { message: 'Quarter must be between 1 and 4' })
  quarter!: number;

  @ApiProperty()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  unit_office_profile!: string;

  @ApiProperty()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  quality_objective!: string;

  @ApiProperty({ format: 'uuid', description: 'User id of the preparer' })
  @IsUUID()
  prepared_by!: string;

  @ApiProperty({ format: 'uuid', description: 'User id of the approver' })
  @IsUUID()
  approved_by!: string;
}
