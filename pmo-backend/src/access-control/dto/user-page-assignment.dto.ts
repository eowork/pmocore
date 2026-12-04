import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsUUID } from 'class-validator';
import { PaginationDto } from '../../common/dto';
import type { User } from '../../database/entities/user.entity';
import type { UserPageAssignment } from '../../database/entities/user-page-assignments.entity';
import {
  AssignmentModuleDto,
  AssignmentUserDto,
} from './user-module-assignment.dto';
import { PaginationMetaDto } from './shared.dto';

export class CreateUserPageAssignmentDto {
  @ApiProperty({
    format: 'uuid',
    description:
      "The user's assignment to the page's module (from /user-module-assignment)",
  })
  @IsUUID()
  user_module_assignment_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'The page to grant; it must belong to that module',
  })
  @IsUUID()
  page_module_id!: string;
}

/** Swaps the granted page for another page of the same module. */
export class UpdateUserPageAssignmentDto {
  @ApiProperty({ format: 'uuid', description: 'The new page' })
  @IsUUID()
  page_module_id!: string;
}

/** Query string for GET /user/page-assignment. Filters that are given are combined with AND. */
export class QueryUserPageAssignmentDto extends PaginationDto {
  // Always sorted by when the page was granted; only the direction can be chosen.
  @ApiPropertyOptional({ enum: ['createdAt'], default: 'createdAt' })
  @IsOptional()
  @IsIn(['createdAt'])
  sort?: string = 'createdAt';

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'desc' })
  @IsOptional()
  @IsIn(['asc', 'desc', 'ASC', 'DESC'])
  order?: string = 'desc';

  @ApiPropertyOptional({ format: 'uuid', description: 'Only this user' })
  @IsOptional()
  @IsUUID()
  user_id?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Only grants under this module assignment',
  })
  @IsOptional()
  @IsUUID()
  user_module_assignment_id?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Only this page' })
  @IsOptional()
  @IsUUID()
  page_module_id?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Only pages of this system module',
  })
  @IsOptional()
  @IsUUID()
  module_id?: string;
}

export class AssignmentPageDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  route!: string;

  @ApiProperty()
  is_active!: boolean;

  @ApiProperty({ type: AssignmentModuleDto })
  module!: AssignmentModuleDto;
}

export class UserPageAssignmentResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  user_module_assignment_id!: string;

  @ApiProperty({ type: AssignmentUserDto })
  user!: AssignmentUserDto;

  @ApiProperty({ type: AssignmentPageDto })
  page!: AssignmentPageDto;

  @ApiProperty({ type: AssignmentUserDto, nullable: true })
  assigned_by!: AssignmentUserDto | null;

  @ApiProperty()
  created_at!: Date;

  /**
   * Expects USER_PAGE_ASSIGNMENT_POPULATE to be loaded. users: the grantees by id, as loaded
   * by the caller (user_id on the module assignment is a plain column, not a relation).
   */
  static fromEntity(
    grant: UserPageAssignment,
    users: ReadonlyMap<string, User>,
  ): UserPageAssignmentResponseDto {
    const page = grant.page_module;
    const assignment = grant.user_module_assignment;
    const assigner = grant.assigned_by;
    return {
      id: grant.id,
      user_module_assignment_id: assignment.id,
      user: AssignmentUserDto.from(
        assignment.userId,
        users.get(assignment.userId),
      ),
      page: {
        id: page.id,
        code: page.code,
        name: page.name,
        route: page.route,
        is_active: page.is_active,
        module: {
          id: page.module.id,
          code: page.module.code,
          name: page.module.name,
        },
      },
      assigned_by: assigner
        ? AssignmentUserDto.from(assigner.id, assigner)
        : null,
      created_at: grant.createdAt,
    };
  }
}

/** Swagger shape of PaginatedResponse<UserPageAssignmentResponseDto>. */
export class UserPageAssignmentListResponseDto {
  @ApiProperty({ type: [UserPageAssignmentResponseDto] })
  data!: UserPageAssignmentResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta!: PaginationMetaDto;
}
