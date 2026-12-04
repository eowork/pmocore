import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { wrap } from '@mikro-orm/core';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { PaginationDto } from '../../common/dto';
import { ModuleType } from '../../common/enums';
import type { User } from '../../database/entities/user.entity';
import type { UserModuleAssignment } from '../../database/entities/user-module-assignment.entity';
import { PaginationMetaDto, toLowerTrimmed } from './shared.dto';

export class CreateUserModuleAssignmentDto {
  @ApiProperty({ format: 'uuid', description: 'The user to assign' })
  @IsUUID()
  user_id!: string;

  @ApiProperty({ format: 'uuid', description: 'The system module to assign' })
  @IsUUID()
  module_id!: string;
}

/**
 * Moves an assignment to another module. The user stays the same: to assign someone else,
 * create a new assignment.
 */
export class UpdateUserModuleAssignmentDto {
  @ApiProperty({ format: 'uuid', description: 'The new system module' })
  @IsUUID()
  module_id!: string;
}

// Columns the list can be sorted by; anything else is a 400.
export const USER_MODULE_ASSIGNMENT_SORTABLE = [
  'assignedAt',
  'createdAt',
] as const;

export type UserModuleAssignmentSortField =
  (typeof USER_MODULE_ASSIGNMENT_SORTABLE)[number];

/** Query string for GET /user-module-assignment. Filters that are given are combined with AND. */
export class QueryUserModuleAssignmentDto extends PaginationDto {
  @ApiPropertyOptional({
    enum: USER_MODULE_ASSIGNMENT_SORTABLE,
    default: 'assignedAt',
  })
  @IsOptional()
  @IsIn(USER_MODULE_ASSIGNMENT_SORTABLE)
  sort?: UserModuleAssignmentSortField = 'assignedAt';

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'desc' })
  @IsOptional()
  @IsIn(['asc', 'desc', 'ASC', 'DESC'])
  order?: string = 'desc';

  @ApiPropertyOptional({ format: 'uuid', description: 'Only this user' })
  @IsOptional()
  @IsUUID()
  user_id?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Only this module' })
  @IsOptional()
  @IsUUID()
  module_id?: string;

  @ApiPropertyOptional({
    example: 'operations',
    description: 'Only the module with this code',
  })
  @IsOptional()
  @Transform(toLowerTrimmed)
  @IsString()
  @MaxLength(100)
  module_code?: string;
}

export class AssignmentUserDto {
  @ApiProperty()
  id!: string;

  @ApiPropertyOptional()
  first_name?: string;

  @ApiPropertyOptional()
  last_name?: string;

  @ApiPropertyOptional()
  email?: string;

  /** Only the id when the user could not be loaded (e.g. deleted). */
  static from(id: string, user: User | undefined): AssignmentUserDto {
    return user
      ? {
          id,
          first_name: user.firstName,
          last_name: user.lastName,
          email: user.email,
        }
      : { id };
  }
}

export class AssignmentModuleDto {
  @ApiProperty()
  id!: string;

  @ApiPropertyOptional()
  code?: string;

  @ApiPropertyOptional()
  name?: string;
}

export class UserModuleAssignmentResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ type: AssignmentUserDto })
  user!: AssignmentUserDto;

  @ApiProperty({
    type: AssignmentModuleDto,
    nullable: true,
    description:
      'Null only for legacy rows with no single module (legacy_module ALL)',
  })
  system_module!: AssignmentModuleDto | null;

  @ApiProperty({
    enum: ModuleType,
    nullable: true,
    description:
      'Deprecated legacy module, kept in step for CONSTRUCTION, REPAIR and OPERATIONS; null for other modules',
  })
  legacy_module!: ModuleType | null;

  @ApiProperty({ type: AssignmentUserDto, nullable: true })
  assigned_by!: AssignmentUserDto | null;

  @ApiProperty()
  assigned_at!: Date;

  @ApiProperty()
  created_at!: Date;

  /** users: the assignment's user and assigner, by id, as loaded by the caller. */
  static fromEntity(
    assignment: UserModuleAssignment,
    users: ReadonlyMap<string, User>,
  ): UserModuleAssignmentResponseDto {
    const module = assignment.system_module;
    return {
      id: assignment.id,
      user: AssignmentUserDto.from(
        assignment.userId,
        users.get(assignment.userId),
      ),
      system_module: module
        ? wrap(module).isInitialized()
          ? { id: module.id, code: module.code, name: module.name }
          : { id: module.id }
        : null,
      legacy_module: assignment.module ?? null,
      assigned_by: assignment.assignedBy
        ? AssignmentUserDto.from(
            assignment.assignedBy,
            users.get(assignment.assignedBy),
          )
        : null,
      assigned_at: assignment.assignedAt,
      created_at: assignment.createdAt,
    };
  }
}

/** Swagger shape of PaginatedResponse<UserModuleAssignmentResponseDto>. */
export class UserModuleAssignmentListResponseDto {
  @ApiProperty({ type: [UserModuleAssignmentResponseDto] })
  data!: UserModuleAssignmentResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta!: PaginationMetaDto;
}
