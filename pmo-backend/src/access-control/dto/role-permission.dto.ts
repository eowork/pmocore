import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsUUID } from 'class-validator';
import { PaginationDto } from '../../common/dto';
import type { Permission } from '../../database/entities/permission.entity';
import type { Role } from '../../database/entities/role.entity';
import type { RolePermission } from '../../database/entities/role-permission.entity';
import { PaginationMetaDto } from './shared.dto';
import { RolePermissionDto } from './role.dto';

export class CreateRolePermissionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  role_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  permission_id!: string;
}

/** Swaps the linked permission for another one; the role stays. */
export class UpdateRolePermissionDto {
  @ApiProperty({ format: 'uuid', description: 'The new permission' })
  @IsUUID()
  permission_id!: string;
}

/** Query string for GET /role-permission. Filters that are given are combined with AND. */
export class QueryRolePermissionDto extends PaginationDto {
  // Always sorted by when the link was made; only the direction can be chosen.
  @ApiPropertyOptional({ enum: ['createdAt'], default: 'createdAt' })
  @IsOptional()
  @IsIn(['createdAt'])
  sort?: string = 'createdAt';

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'desc' })
  @IsOptional()
  @IsIn(['asc', 'desc', 'ASC', 'DESC'])
  order?: string = 'desc';

  @ApiPropertyOptional({ format: 'uuid', description: 'Only this role' })
  @IsOptional()
  @IsUUID()
  role_id?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Only this permission' })
  @IsOptional()
  @IsUUID()
  permission_id?: string;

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
}

export class RolePermissionRoleDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ nullable: true, type: String })
  display_name!: string | null;
}

export class RolePermissionResponseDto {
  @ApiProperty({ type: RolePermissionRoleDto })
  role!: RolePermissionRoleDto;

  @ApiProperty({ type: RolePermissionDto })
  permission!: RolePermissionDto;

  @ApiProperty({ nullable: true, type: String })
  created_by!: string | null;

  @ApiProperty()
  createdAt!: Date;

  /** permission is expected to have page_module loaded. */
  static fromEntity(
    link: RolePermission,
    role: Role,
    permission: Permission,
  ): RolePermissionResponseDto {
    return {
      role: {
        id: role.id,
        name: role.name,
        display_name: role.displayName ?? null,
      },
      permission: RolePermissionDto.fromEntity(permission),
      created_by: link.createdBy ?? null,
      createdAt: link.createdAt,
    };
  }
}

/** Swagger shape of PaginatedResponse<RolePermissionResponseDto>. */
export class RolePermissionListResponseDto {
  @ApiProperty({ type: [RolePermissionResponseDto] })
  data!: RolePermissionResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta!: PaginationMetaDto;
}
