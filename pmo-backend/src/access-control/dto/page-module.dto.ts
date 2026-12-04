import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { wrap } from '@mikro-orm/core';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { BooleanQuery, PaginationDto } from '../../common/dto';
import type { PageModule } from '../../database/entities/page-module.entity';
import {
  CODE_PATTERN,
  CODE_PATTERN_MESSAGE,
  PaginationMetaDto,
  toLowerTrimmed,
  trimmed,
} from './shared.dto';

// An app path: starts with '/', no whitespace. Query strings and fragments are not part of
// a page's route.
const ROUTE_PATTERN = /^\/[^\s?#]*$/;

export class CreatePageModuleDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Id of the system module the page belongs to',
  })
  @IsUUID()
  module_id!: string;

  @ApiProperty({ maxLength: 100, example: 'UPR' })
  @Transform(trimmed)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiProperty({
    maxLength: 100,
    example: 'operations_upr',
    description:
      'Unique across all modules: lowercase letters and digits, words joined by "-" or "_"',
  })
  @Transform(toLowerTrimmed)
  @IsString()
  @MaxLength(100)
  @Matches(CODE_PATTERN, { message: CODE_PATTERN_MESSAGE })
  code!: string;

  @ApiProperty({ maxLength: 100, example: '/university-operations/upr' })
  @Transform(trimmed)
  @IsString()
  @MaxLength(100)
  @Matches(ROUTE_PATTERN, {
    message:
      'route must start with "/" and contain no spaces, query string or fragment',
  })
  route!: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Transform(trimmed)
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

export class UpdatePageModuleDto extends PartialType(CreatePageModuleDto) {}

// Columns the list can be sorted by; anything else is a 400.
export const PAGE_MODULE_SORTABLE = [
  'sort_order',
  'name',
  'code',
  'route',
  'createdAt',
  'updatedAt',
] as const;

export type PageModuleSortField = (typeof PAGE_MODULE_SORTABLE)[number];

/** Query string for GET /page-module. Filters that are given are combined with AND. */
export class QueryPageModuleDto extends PaginationDto {
  @ApiPropertyOptional({
    enum: PAGE_MODULE_SORTABLE,
    default: 'sort_order',
    description:
      'sort_order lists pages grouped by their module, in module order',
  })
  @IsOptional()
  @IsIn(PAGE_MODULE_SORTABLE)
  sort?: PageModuleSortField = 'sort_order';

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'asc' })
  @IsOptional()
  @IsIn(['asc', 'desc', 'ASC', 'DESC'])
  order?: string = 'asc';

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Only pages of this module',
  })
  @IsOptional()
  @IsUUID()
  module_id?: string;

  @ApiPropertyOptional({
    example: 'operations',
    description: 'Only pages of the module with this code',
  })
  @IsOptional()
  @Transform(toLowerTrimmed)
  @IsString()
  @MaxLength(100)
  module_code?: string;

  @ApiPropertyOptional({
    description: 'Only active (true) or inactive (false)',
  })
  @IsOptional()
  @BooleanQuery()
  @IsBoolean()
  is_active?: boolean;

  @ApiPropertyOptional({
    description: 'Case-insensitive partial match on name, code or route',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}

/** The module a page belongs to, as embedded in the page response. */
export class PageModuleParentDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ required: false })
  code?: string;

  @ApiProperty({ required: false })
  name?: string;
}

export class PageModuleResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ type: PageModuleParentDto })
  module!: PageModuleParentDto;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  route!: string;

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

  /** The module's code and name are included when it is loaded, its id always. */
  static fromEntity(page: PageModule): PageModuleResponseDto {
    const module = page.module;
    const loaded = wrap(module).isInitialized();
    return {
      id: page.id,
      module: loaded
        ? { id: module.id, code: module.code, name: module.name }
        : { id: module.id },
      name: page.name,
      code: page.code,
      route: page.route,
      description: page.description ?? null,
      sort_order: page.sort_order,
      is_active: page.is_active,
      createdAt: page.createdAt,
      updatedAt: page.updatedAt,
    };
  }
}

/** Swagger shape of PaginatedResponse<PageModuleResponseDto>. */
export class PageModuleListResponseDto {
  @ApiProperty({ type: [PageModuleResponseDto] })
  data!: PageModuleResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta!: PaginationMetaDto;
}
