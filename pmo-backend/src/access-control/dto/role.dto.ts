import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { BooleanQuery, PaginationDto } from '../../common/dto';
import type { Permission } from '../../database/entities/permission.entity';
import type { Role } from '../../database/entities/role.entity';
import { PaginationMetaDto, trimmed } from './shared.dto';

/**
 * Roles the code checks by name (@Roles(...), seeds, login). They cannot be renamed or
 * deleted, whatever their is_system flag says.
 */
export const BUILT_IN_ROLE_NAMES = [
  'SuperAdmin',
  'Admin',
  'Staff',
  'Viewer',
  'Auditor',
  'Contractor',
] as const;

// Role names are matched exactly by @Roles(), so they keep their case: a letter first, then
// letters, digits, spaces, "_" or "-".
const ROLE_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9 _-]*$/;

export class CreateRoleDto {
  @ApiProperty({ maxLength: 100, example: 'BudgetOfficer' })
  @Transform(trimmed)
  @IsString()
  @MaxLength(100)
  @Matches(ROLE_NAME_PATTERN, {
    message:
      'name must start with a letter and contain only letters, digits, spaces, "_" or "-"',
  })
  name!: string;

  @ApiPropertyOptional({ maxLength: 255, nullable: true })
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

  @ApiPropertyOptional({ minimum: 0, nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  rank?: number | null;

  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    description:
      "The role's permissions. On update the list replaces the current set; omit it to leave them unchanged, send [] to remove all.",
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsUUID('all', { each: true })
  permission_ids?: string[];
}

/** Only the fields sent change. Built-in and system roles cannot be renamed. */
export class UpdateRoleDto extends PartialType(CreateRoleDto) {}

export const ROLE_SORTABLE = [
  'name',
  'rank',
  'createdAt',
  'updatedAt',
] as const;

export type RoleSortField = (typeof ROLE_SORTABLE)[number];

/** Query string for GET /role. Filters that are given are combined with AND. */
export class QueryRoleDto extends PaginationDto {
  @ApiPropertyOptional({ enum: ROLE_SORTABLE, default: 'name' })
  @IsOptional()
  @IsIn(ROLE_SORTABLE)
  sort?: RoleSortField = 'name';

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'asc' })
  @IsOptional()
  @IsIn(['asc', 'desc', 'ASC', 'DESC'])
  order?: string = 'asc';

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

export class RolePermissionPageDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;
}

export class RolePermissionDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ nullable: true, type: String })
  display_name!: string | null;

  @ApiProperty({ type: RolePermissionPageDto, nullable: true })
  page_module!: RolePermissionPageDto | null;

  /** Expects page_module to be loaded. */
  static fromEntity(permission: Permission): RolePermissionDto {
    const page = permission.page_module;
    return {
      id: permission.id,
      name: permission.name,
      display_name: permission.displayName ?? null,
      page_module: page
        ? { id: page.id, code: page.code, name: page.name }
        : null,
    };
  }
}

export class RoleResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ nullable: true, type: String })
  display_name!: string | null;

  @ApiProperty({ nullable: true, type: String })
  description!: string | null;

  @ApiProperty({ nullable: true, type: Number })
  rank!: number | null;

  @ApiProperty()
  is_system!: boolean;

  @ApiProperty({
    description: 'Built-in or system role: cannot be renamed or deleted',
  })
  is_protected!: boolean;

  @ApiProperty({ description: 'Users holding the role' })
  user_count!: number;

  @ApiProperty({ type: [RolePermissionDto] })
  permissions!: RolePermissionDto[];

  @ApiProperty({ nullable: true, type: String })
  created_by!: string | null;

  @ApiProperty({ nullable: true, type: String })
  updated_by!: string | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;

  static fromEntity(
    role: Role,
    permissions: Permission[],
    userCount: number,
  ): RoleResponseDto {
    return {
      id: role.id,
      name: role.name,
      display_name: role.displayName ?? null,
      description: role.description ?? null,
      rank: role.rank ?? null,
      is_system: role.isSystem,
      is_protected: isProtectedRole(role),
      user_count: userCount,
      permissions: permissions.map((p) => RolePermissionDto.fromEntity(p)),
      created_by: role.createdBy ?? null,
      updated_by: role.updatedBy ?? null,
      createdAt: role.createdAt,
      updatedAt: role.updatedAt,
    };
  }
}

/** Built-in roles (by name) and roles flagged is_system. */
export function isProtectedRole(
  role: Pick<Role, 'name' | 'isSystem'>,
): boolean {
  return (
    role.isSystem ||
    (BUILT_IN_ROLE_NAMES as readonly string[]).includes(role.name)
  );
}

/** Swagger shape of PaginatedResponse<RoleResponseDto>. */
export class RoleListResponseDto {
  @ApiProperty({ type: [RoleResponseDto] })
  data!: RoleResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta!: PaginationMetaDto;
}
