import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { SystemModule } from '../../database/entities/system-module.entity';
import { User } from '../../database/entities/user.entity';
import { UserModuleAssignment } from '../../database/entities/user-module-assignment.entity';
import { UserModuleAssignmentRepository } from '../../common/repository/user-module-assignment.repository';
import { legacyModuleForSystemCode } from '../../common/utils/legacy-module-type';
import {
  createPaginatedResponse,
  type PaginatedResponse,
} from '../../common/dto';
import {
  CreateUserModuleAssignmentDto,
  QueryUserModuleAssignmentDto,
  UpdateUserModuleAssignmentDto,
  UserModuleAssignmentResponseDto,
} from '../dto';

/**
 * Assigns system modules to users. system_module is the source of truth; the legacy module
 * column is kept in step (see common/utils/legacy-module-type.ts) because the existing
 * access checks still read it.
 */
@Injectable()
export class UserModuleAssignmentService {
  constructor(
    @InjectRepository(UserModuleAssignment)
    private readonly assignmentRepository: UserModuleAssignmentRepository,
  ) {}

  async findAll(
    query: QueryUserModuleAssignmentDto,
  ): Promise<PaginatedResponse<UserModuleAssignmentResponseDto>> {
    const { page = 1, limit = 20 } = query;
    const [assignments, total] =
      await this.assignmentRepository.findAllPaginated(query);
    const users = await this.loadUsers(assignments);
    return createPaginatedResponse(
      assignments.map((a) =>
        UserModuleAssignmentResponseDto.fromEntity(a, users),
      ),
      total,
      page,
      limit,
    );
  }

  async findOne(id: string): Promise<UserModuleAssignmentResponseDto> {
    return this.toResponse(await this.findOrFail(id));
  }

  /**
   * 400 if the user does not exist or is inactive, or the module does not exist or is
   * inactive. 409 if the user already has the module.
   */
  async create(
    dto: CreateUserModuleAssignmentDto,
    assignedById: string,
  ): Promise<UserModuleAssignmentResponseDto> {
    const em = this.assignmentRepository.getEntityManager();

    const user = await em.findOne(User, { id: dto.user_id });
    if (!user || !user.isActive) {
      throw new BadRequestException(
        `User ${dto.user_id} not found or inactive`,
      );
    }
    const module = await this.loadActiveModule(dto.module_id);
    await this.assertNotAssigned(dto.user_id, module);

    const assignment = this.assignmentRepository.create({
      userId: dto.user_id,
      system_module: module,
      module: legacyModuleForSystemCode(module.code),
      assignedBy: assignedById,
    });
    em.persist(assignment);
    await em.flush();
    return this.toResponse(assignment);
  }

  /**
   * Moves the assignment to another module. 409 if the user already has that module, or if
   * page grants hang off this assignment: they are pages of the current module and would
   * end up under the wrong one.
   */
  async update(
    id: string,
    dto: UpdateUserModuleAssignmentDto,
  ): Promise<UserModuleAssignmentResponseDto> {
    const assignment = await this.findOrFail(id);
    if (assignment.system_module?.id === dto.module_id) {
      return this.toResponse(assignment);
    }

    const grants = await this.assignmentRepository.countPageGrants(id);
    if (grants > 0) {
      throw new ConflictException(
        `This assignment has ${grants} page grant(s) in its current module; remove them before moving it to another module`,
      );
    }

    const module = await this.loadActiveModule(dto.module_id);
    await this.assertNotAssigned(assignment.userId, module);

    assignment.system_module = module;
    assignment.module = legacyModuleForSystemCode(module.code);
    await this.assignmentRepository.getEntityManager().flush();
    return this.toResponse(assignment);
  }

  /**
   * Revokes the module from the user. The database also deletes the page grants under the
   * assignment (on delete cascade): without the module the user has none of its pages.
   */
  async remove(id: string): Promise<void> {
    const assignment = await this.findOrFail(id);
    await this.assignmentRepository
      .getEntityManager()
      .remove(assignment)
      .flush();
  }

  private async findOrFail(id: string): Promise<UserModuleAssignment> {
    const assignment = await this.assignmentRepository.findOne(
      { id },
      { populate: ['system_module'] },
    );
    if (!assignment) {
      throw new NotFoundException(`User module assignment ${id} not found`);
    }
    return assignment;
  }

  // A module id in the body that does not exist is a bad request, not a missing resource.
  private async loadActiveModule(moduleId: string): Promise<SystemModule> {
    const module = await this.assignmentRepository
      .getEntityManager()
      .findOne(SystemModule, { id: moduleId });
    if (!module) {
      throw new BadRequestException(`System module ${moduleId} not found`);
    }
    if (!module.is_active) {
      throw new BadRequestException(
        `System module "${module.code}" is inactive and cannot be assigned`,
      );
    }
    return module;
  }

  /**
   * 409 if the user already has the module. There is no unique constraint on
   * (user_id, module_id): production may hold legacy duplicates, so this is checked here.
   */
  private async assertNotAssigned(
    userId: string,
    module: SystemModule,
  ): Promise<void> {
    const existing = await this.assignmentRepository.findForUserAndModule(
      userId,
      module.id,
    );
    if (existing) {
      throw new ConflictException(
        `User ${userId} is already assigned to module "${module.code}"`,
      );
    }
  }

  private async toResponse(
    assignment: UserModuleAssignment,
  ): Promise<UserModuleAssignmentResponseDto> {
    const users = await this.loadUsers([assignment]);
    return UserModuleAssignmentResponseDto.fromEntity(assignment, users);
  }

  // user_id and assigned_by are plain uuid columns, not relations, so their users are loaded
  // in one query for the whole page.
  private async loadUsers(
    assignments: UserModuleAssignment[],
  ): Promise<Map<string, User>> {
    const ids = [
      ...new Set(
        assignments.flatMap((a) =>
          a.assignedBy ? [a.userId, a.assignedBy] : [a.userId],
        ),
      ),
    ];
    if (ids.length === 0) return new Map();
    const users = await this.assignmentRepository
      .getEntityManager()
      .find(User, { id: { $in: ids } });
    return new Map(users.map((u) => [u.id, u]));
  }
}
