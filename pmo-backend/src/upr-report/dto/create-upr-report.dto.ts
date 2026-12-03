import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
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
 * user, so neither is accepted from the client. prepared_by and approved_by are the names
 * printed on the form, typed as they should appear (titles and extensions included).
 * prepared_by defaults to the signed-in user's name.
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

  @ApiPropertyOptional({
    maxLength: 255,
    example: 'Juan Dela Cruz, MIT',
    description: 'Printed name of the preparer. Defaults to your name.',
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  prepared_by?: string;

  @ApiPropertyOptional({
    maxLength: 255,
    example: 'Maria Santos, PhD',
    description: 'Printed name of the approver',
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  approved_by?: string;
}
