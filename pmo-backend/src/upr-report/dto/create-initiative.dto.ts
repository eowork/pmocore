import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** Body for POST /upr/initiatives. */
export class CreateInitiativeDto {
  @ApiProperty({ format: 'uuid', description: 'The UPR report to add it to' })
  @IsUUID()
  report_id!: string;

  @ApiProperty({ maxLength: 150 })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  title!: string;

  @ApiPropertyOptional({
    format: 'date-time',
    description: 'Defaults to now when omitted',
  })
  @IsOptional()
  @IsDateString()
  date_conducted?: string;

  @ApiProperty()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  description!: string;

  @ApiPropertyOptional({
    nullable: true,
    example: 'https://drive.google.com/…',
  })
  @IsOptional()
  @IsUrl({ require_protocol: true })
  drive_link?: string | null;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description:
      'An attachment the current user uploaded, not linked to another initiative',
  })
  @IsOptional()
  @IsUUID()
  attachment_id?: string | null;

  @ApiPropertyOptional({
    minimum: 1,
    description: 'Defaults to the end of the report’s list',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  sort_order?: number;
}
