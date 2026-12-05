import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { BooleanQuery, PaginationDto } from '../../common/dto';
import type { Permission } from '../../database/entities/permission.entity';
import { PaginationMetaDto, toLowerTrimmed, trimmed } from './shared.dto';

/**
 * Permission names are the keys code checks against, e.g. "users.unlock_account": lowercase
 * letters and digits, words joined by ".", "_" or "-".
 */
export const PERMISSION_NAME_PATTERN = /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/;

const PERMISSION_NAME_MESSAGE =
  'name must be lowercase letters and digits, words joined by ".", "_" or "-"';

// resource and action use the same alphabet without dots.
const SEGMENT_PATTERN = /^[a-z0-9]+(?:[_-][a-z0-9]+)*$/;

export class CreatePermissionDto {
  @ApiProperty({ maxLength: 100, example: 'upr.approve' })
  @Transform(toLowerTrimmed)
  @IsString()
  @MaxLength(100)
  @Matches(PERMISSION_NAME_PATTERN, { message: PERMISSION_NAME_MESSAGE })
  name!: string;

  @ApiPropertyOptional({
    maxLength: 255,
    nullable: true,
    example: 'Approve UPR',
  })
  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(255)
  display_name?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Transform(trimmed)
  @IsString()
  description?: string | null;

  @ApiProperty({ maxLength: 100, example: 'report' })
  @Transform(toLowerTrimmed)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  @Matches(SEGMENT_PATTERN, {
    message:
      'resource must be lowercase letters and digits, words joined by "_" or "-"',
  })
  resource!: string;

  @ApiProperty({ maxLength: 100, example: 'approve' })
  @Transform(toLowerTrimmed)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  @Matches(SEGMENT_PATTERN, {
    message:
      'action must be lowercase letters and digits, words joined by "_" or "-"',
  })
  action!: string;

  @ApiPropertyOptional({
    maxLength: 100,
    nullable: true,
    description: 'Legacy free-text module key; prefer page_module_id',
  })
  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(100)
  module?: string | null;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description:
      'Page the permission belongs to; it appears under that page in page_permission_grants',
  })
  @IsOptional()
  @IsUUID()
  page_module_id?: string | null;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    nullable: true,
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, any> | null;
}

/**
 * Only the fields sent change. A system permission's name cannot change (code refers to it
 * by name); is_system itself is not editable through the API.
 */
export class UpdatePermissionDto extends PartialType(CreatePermissionDto) {}

export const PERMISSION_SORTABLE = [
  'name',
  'resource',
  'action',
  'createdAt',
  'updatedAt',
] as const;

export type PermissionSortField = (typeof PERMISSION_SORTABLE)[number];

/** Query string for GET /permission. Filters that are given are combined with AND. */
export class QueryPermissionDto extends PaginationDto {
  @ApiPropertyOptional({ enum: PERMISSION_SORTABLE, default: 'name' })
  @IsOptional()
  @IsIn(PERMISSION_SORTABLE)
  sort?: PermissionSortField = 'name';

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'asc' })
  @IsOptional()
  @IsIn(['asc', 'desc', 'ASC', 'DESC'])
  order?: string = 'asc';

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Only permissions of this page',
  })
  @IsOptional()
  @IsUUID()
  page_module_id?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Only permissions of pages in this system module',
  })
  @IsOptional()
  @IsUUID()
  module_id?: string;

  @ApiPropertyOptional({
    description:
      'true: only permissions with no page; false: only ones with a page',
  })
  @IsOptional()
  @BooleanQuery()
  @IsBoolean()
  unlinked?: boolean;

  @ApiPropertyOptional({ example: 'report' })
  @IsOptional()
  @Transform(toLowerTrimmed)
  @IsString()
  @MaxLength(100)
  resource?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @BooleanQuery()
  @IsBoolean()
  is_system?: boolean;

  @ApiPropertyOptional({
    description:
      'Case-insensitive partial match on name, display name or description',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}

export class PermissionPageDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  is_active!: boolean;

  @ApiProperty({ description: 'The system module of the page: id, code, name' })
  module!: { id: string; code: string; name: string };
}

export class PermissionResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ nullable: true, type: String })
  display_name!: string | null;

  @ApiProperty({ nullable: true, type: String })
  description!: string | null;

  @ApiProperty()
  resource!: string;

  @ApiProperty()
  action!: string;

  @ApiProperty({ nullable: true, type: String })
  module!: string | null;

  @ApiProperty({ type: PermissionPageDto, nullable: true })
  page_module!: PermissionPageDto | null;

  @ApiProperty()
  is_system!: boolean;

  @ApiProperty({ nullable: true, type: Object })
  metadata!: Record<string, any> | null;

  @ApiProperty({ nullable: true, type: String })
  created_by!: string | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;

  /** Expects page_module and page_module.module to be loaded. */
  static fromEntity(permission: Permission): PermissionResponseDto {
    const page = permission.page_module;
    return {
      id: permission.id,
      name: permission.name,
      display_name: permission.displayName ?? null,
      description: permission.description ?? null,
      resource: permission.resource,
      action: permission.action,
      module: permission.module ?? null,
      page_module: page
        ? {
            id: page.id,
            code: page.code,
            name: page.name,
            is_active: page.is_active,
            module: {
              id: page.module.id,
              code: page.module.code,
              name: page.module.name,
            },
          }
        : null,
      is_system: permission.isSystem,
      metadata: permission.metadata ?? null,
      created_by: permission.createdBy ?? null,
      createdAt: permission.createdAt,
      updatedAt: permission.updatedAt,
    };
  }
}

/** Swagger shape of PaginatedResponse<PermissionResponseDto>. */
export class PermissionListResponseDto {
  @ApiProperty({ type: [PermissionResponseDto] })
  data!: PermissionResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta!: PaginationMetaDto;
}
