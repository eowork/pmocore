import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import {
  ACCESS_LEVEL_VALUES,
  ACCESS_REQUEST_MODULE_VALUES,
} from '../../common/enums';

const toLowerTrimmedList = ({ value }: { value: unknown }) =>
  Array.isArray(value)
    ? value.map((v) => (typeof v === 'string' ? v.trim().toLowerCase() : v))
    : value;

/**
 * Two shapes:
 * - Page request: requested_module is a system module code ('operations', 'construction')
 *   and requested_pages names one or more of its active pages. No level.
 * - Legacy level request: requested_module is one of ACCESS_REQUEST_MODULE_VALUES and
 *   requested_level is required.
 * The service checks which one applies.
 */
export class CreateAccessRequestDto {
  @ApiProperty({
    example: 'operations',
    description: `A system module code for a page request, or a legacy key (${ACCESS_REQUEST_MODULE_VALUES.join(', ')}) with requested_level`,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  requested_module!: string;

  @ApiProperty({
    required: false,
    type: [String],
    example: ['operations_upr'],
    description: 'Page codes (page_modules.code) in requested_module',
  })
  @IsOptional()
  @Transform(toLowerTrimmedList)
  @IsArray()
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  requested_pages?: string[];

  @ApiProperty({
    required: false,
    example: 'Contributor',
    enum: ACCESS_LEVEL_VALUES,
    description: 'Legacy level requests only',
  })
  @IsOptional()
  @IsIn(ACCESS_LEVEL_VALUES)
  requested_level?: string;

  @ApiProperty({
    required: false,
    example: 'I handle infrastructure project encoding for my office.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  justification?: string;
}
