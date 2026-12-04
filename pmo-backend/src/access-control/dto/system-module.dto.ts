import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { BooleanQuery, PaginationDto } from '../../common/dto';
import type { SystemModule } from '../../database/entities/system-module.entity';

// Lowercase words joined by '-' or '_', e.g. "university-operations". The code is the key the
// application refers to a module by, so it is normalised to lowercase before validation.
const CODE_PATTERN = /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/;

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateSystemModuleDto {
  @ApiProperty({ maxLength: 100, example: 'University Operations' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiProperty({
    maxLength: 100,
    example: 'university-operations',
    description:
      'Unique key: lowercase letters and digits, words joined by "-" or "_"',
  })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString()
  @MaxLength(100)
  @Matches(CODE_PATTERN, {
    message:
      'code must be lowercase letters and digits, words joined by "-" or "_"',
  })
  code!: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Transform(trim)
  @IsString()
  description?: string | null;

  @ApiPropertyOptional({ minimum: 0, default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  sort_order?: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

export class UpdateSystemModuleDto extends PartialType(CreateSystemModuleDto) {}

// Columns the list can be sorted by; anything else is a 400.
export const SYSTEM_MODULE_SORTABLE = [
  'sort_order',
  'name',
  'code',
  'createdAt',
  'updatedAt',
] as const;

export type SystemModuleSortField = (typeof SYSTEM_MODULE_SORTABLE)[number];

/** Query string for GET /system-module. Filters that are given are combined with AND. */
export class QuerySystemModuleDto extends PaginationDto {
  @ApiPropertyOptional({ enum: SYSTEM_MODULE_SORTABLE, default: 'sort_order' })
  @IsOptional()
  @IsIn(SYSTEM_MODULE_SORTABLE)
  sort?: SystemModuleSortField = 'sort_order';

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'asc' })
  @IsOptional()
  @IsIn(['asc', 'desc', 'ASC', 'DESC'])
  order?: string = 'asc';

  @ApiPropertyOptional({
    description: 'Only active (true) or inactive (false)',
  })
  @IsOptional()
  @BooleanQuery()
  @IsBoolean()
  is_active?: boolean;

  @ApiPropertyOptional({
    description: 'Case-insensitive partial match on name or code',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}

export class SystemModuleResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty({ nullable: true, type: String })
  description!: string | null;

  @ApiProperty()
  sort_order!: number;

  @ApiProperty()
  is_active!: boolean;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;

  static fromEntity(module: SystemModule): SystemModuleResponseDto {
    return {
      id: module.id,
      name: module.name,
      code: module.code,
      description: module.description ?? null,
      sort_order: module.sort_order,
      is_active: module.is_active,
      createdAt: module.createdAt,
      updatedAt: module.updatedAt,
    };
  }
}

class SystemModulePaginationMetaDto {
  @ApiProperty()
  total!: number;

  @ApiProperty()
  page!: number;

  @ApiProperty()
  limit!: number;

  @ApiProperty()
  totalPages!: number;
}

/** Swagger shape of PaginatedResponse<SystemModuleResponseDto>. */
export class SystemModuleListResponseDto {
  @ApiProperty({ type: [SystemModuleResponseDto] })
  data!: SystemModuleResponseDto[];

  @ApiProperty({ type: SystemModulePaginationMetaDto })
  meta!: SystemModulePaginationMetaDto;
}
