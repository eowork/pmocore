import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { UniqueConstraintViolationException } from '@mikro-orm/postgresql';
import { PageModule } from '../../database/entities/page-module.entity';
import { User } from '../../database/entities/user.entity';
import { UserModuleAssignment } from '../../database/entities/user-module-assignment.entity';
import { UserPageAssignment } from '../../database/entities/user-page-assignments.entity';
import {
  createPaginatedResponse,
  type PaginatedResponse,
} from '../../common/dto';
import {
  CreateUserPageAssignmentDto,
  QueryUserPageAssignmentDto,
  UpdateUserPageAssignmentDto,
  UserPageAssignmentResponseDto,
} from '../dto';
import {
  USER_PAGE_ASSIGNMENT_POPULATE,
  UserPageAssignmentRepository,
} from '../repository/user-page-assignment.repository';

/**
 * Grants pages to users. A page is granted under the user's assignment to the page's module,
 * so a user can only be given pages of modules they hold. The database cannot check that the
 * page and the assignment are on the same module; assertSameModule does.
 */
@Injectable()
export class UserPageAssignmentService {
  constructor(
    @InjectRepository(UserPageAssignment)
    private readonly grantRepository: UserPageAssignmentRepository,
  ) {}

  async findAll(
    query: QueryUserPageAssignmentDto,
  ): Promise<PaginatedResponse<UserPageAssignmentResponseDto>> {
    const { page = 1, limit = 20 } = query;
    const [grants, total] = await this.grantRepository.findAllPaginated(query);
    const users = await this.loadUsers(grants);
    return createPaginatedResponse(
      grants.map((g) => UserPageAssignmentResponseDto.fromEntity(g, users)),
      total,
      page,
      limit,
    );
  }

  async findOne(id: string): Promise<UserPageAssignmentResponseDto> {
    return this.toResponse(await this.findOrFail(id));
  }

  /**
   * 400 if the module assignment or the page does not exist, the page is inactive, or the
   * page is not in the assignment's module. 409 if the page is already granted.
   */
  async create(
    dto: CreateUserPageAssignmentDto,
    assignedById: string,
  ): Promise<UserPageAssignmentResponseDto> {
    const em = this.grantRepository.getEntityManager();

    const assignment = await em.findOne(
      UserModuleAssignment,
      { id: dto.user_module_assignment_id },
      { populate: ['system_module'] },
    );
    if (!assignment) {
      throw new BadRequestException(
        `User module assignment ${dto.user_module_assignment_id} not found`,
      );
    }
    const page = await this.loadActivePage(dto.page_module_id);
    this.assertSameModule(assignment, page);
    await this.assertNotGranted(assignment.id, page);

    const grant = this.grantRepository.create({
      user_module_assignment: assignment,
      page_module: page,
      assigned_by: em.getReference(User, assignedById),
    });
    em.persist(grant);
    await this.flush(page.code);
    return this.toResponse(await this.findOrFail(grant.id));
  }

  /**
   * Swaps the granted page for another page of the same module. 400 if the page does not
   * exist, is inactive or is in another module; 409 if it is already granted.
   */
  async update(
    id: string,
    dto: UpdateUserPageAssignmentDto,
  ): Promise<UserPageAssignmentResponseDto> {
    const grant = await this.findOrFail(id);
    if (grant.page_module.id === dto.page_module_id) {
      return this.toResponse(grant);
    }

    const page = await this.loadActivePage(dto.page_module_id);
    this.assertSameModule(grant.user_module_assignment, page);
    await this.assertNotGranted(grant.user_module_assignment.id, page);

    grant.page_module = page;
    await this.flush(page.code);
    return this.toResponse(grant);
  }

  /** Revokes the page from the user. Their module assignment is kept. */
  async remove(id: string): Promise<void> {
    const grant = await this.findOrFail(id);
    await this.grantRepository.getEntityManager().remove(grant).flush();
  }

  private async findOrFail(id: string): Promise<UserPageAssignment> {
    const grant = await this.grantRepository.findOne(
      { id },
      { populate: USER_PAGE_ASSIGNMENT_POPULATE },
    );
    if (!grant) {
      throw new NotFoundException(`User page assignment ${id} not found`);
    }
    return grant;
  }

  // A page id in the body that does not exist is a bad request, not a missing resource.
  private async loadActivePage(pageId: string): Promise<PageModule> {
    const page = await this.grantRepository
      .getEntityManager()
      .findOne(PageModule, { id: pageId }, { populate: ['module'] });
    if (!page) {
      throw new BadRequestException(`Page module ${pageId} not found`);
    }
    if (!page.is_active) {
      throw new BadRequestException(
        `Page "${page.code}" is inactive and cannot be granted`,
      );
    }
    return page;
  }

  /**
   * 400 unless the page is in the module of the assignment. Legacy ALL assignments have no
   * system module, so no page can be granted under them.
   */
  private assertSameModule(
    assignment: UserModuleAssignment,
    page: PageModule,
  ): void {
    const moduleId = assignment.system_module?.id;
    if (!moduleId) {
      throw new BadRequestException(
        'This module assignment has no system module (legacy ALL); assign the module itself first',
      );
    }
    if (page.module.id !== moduleId) {
      throw new BadRequestException(
        `Page "${page.code}" belongs to module "${page.module.code}", not to the module of this assignment`,
      );
    }
  }

  private async assertNotGranted(
    assignmentId: string,
    page: PageModule,
  ): Promise<void> {
    const existing = await this.grantRepository.findForAssignmentAndPage(
      assignmentId,
      page.id,
    );
    if (existing) {
      throw new ConflictException(
        `Page "${page.code}" is already granted under this module assignment`,
      );
    }
  }

  // The unique constraint still catches two requests racing past assertNotGranted.
  private async flush(pageCode: string): Promise<void> {
    try {
      await this.grantRepository.getEntityManager().flush();
    } catch (error) {
      if (error instanceof UniqueConstraintViolationException) {
        throw new ConflictException(
          `Page "${pageCode}" is already granted under this module assignment`,
        );
      }
      throw error;
    }
  }

  private async toResponse(
    grant: UserPageAssignment,
  ): Promise<UserPageAssignmentResponseDto> {
    const users = await this.loadUsers([grant]);
    return UserPageAssignmentResponseDto.fromEntity(grant, users);
  }

  // The grantee's id is a plain column on the module assignment, so the users of a whole
  // page of grants are loaded in one query.
  private async loadUsers(
    grants: UserPageAssignment[],
  ): Promise<Map<string, User>> {
    const ids = [
      ...new Set(grants.map((g) => g.user_module_assignment.userId)),
    ];
    if (ids.length === 0) return new Map();
    const users = await this.grantRepository
      .getEntityManager()
      .find(User, { id: { $in: ids } });
    return new Map(users.map((u) => [u.id, u]));
  }
}
