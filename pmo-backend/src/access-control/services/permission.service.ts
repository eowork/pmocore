import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { UniqueConstraintViolationException } from '@mikro-orm/postgresql';
import { PageModule } from '../../database/entities/page-module.entity';
import { Permission } from '../../database/entities/permission.entity';
import {
  createPaginatedResponse,
  type PaginatedResponse,
} from '../../common/dto';
import {
  CreatePermissionDto,
  PermissionResponseDto,
  QueryPermissionDto,
  UpdatePermissionDto,
} from '../dto';
import {
  PERMISSION_POPULATE,
  PermissionRepository,
} from '../repository/permission.repository';

/**
 * The permissions catalog. Permissions are soft-deleted (deletedAt): role_permissions rows
 * that point at a deleted permission are kept but no longer count, since every read goes
 * through the notDeleted filter.
 */
@Injectable()
export class PermissionService {
  constructor(
    @InjectRepository(Permission)
    private readonly permissionRepository: PermissionRepository,
  ) {}

  async findAll(
    query: QueryPermissionDto,
  ): Promise<PaginatedResponse<PermissionResponseDto>> {
    const { page = 1, limit = 20 } = query;
    const [permissions, total] =
      await this.permissionRepository.findAllPaginated(query);
    return createPaginatedResponse(
      permissions.map((p) => PermissionResponseDto.fromEntity(p)),
      total,
      page,
      limit,
    );
  }

  async findOne(id: string): Promise<PermissionResponseDto> {
    return PermissionResponseDto.fromEntity(await this.findOrFail(id));
  }

  /** 400 if the page does not exist; 409 if the name is taken (deleted names included). */
  async create(
    dto: CreatePermissionDto,
    createdById: string,
  ): Promise<PermissionResponseDto> {
    await this.assertNameFree(dto.name);
    const page = await this.loadPage(dto.page_module_id);

    const permission = this.permissionRepository.create({
      name: dto.name,
      displayName: dto.display_name ?? null,
      description: dto.description ?? null,
      resource: dto.resource,
      action: dto.action,
      module: dto.module ?? null,
      page_module: page,
      metadata: dto.metadata ?? undefined,
      isSystem: false,
      createdBy: createdById,
    });
    this.permissionRepository.getEntityManager().persist(permission);
    await this.flush(permission.name);
    return this.findOne(permission.id);
  }

  /**
   * Only the fields sent change; page_module_id: null unlinks the page. 400 if the page does
   * not exist or a system permission is renamed; 409 if the new name is taken.
   */
  async update(
    id: string,
    dto: UpdatePermissionDto,
  ): Promise<PermissionResponseDto> {
    const permission = await this.findOrFail(id);

    if (dto.name !== undefined && dto.name !== permission.name) {
      if (permission.isSystem) {
        throw new BadRequestException(
          `"${permission.name}" is a system permission; its name cannot change`,
        );
      }
      await this.assertNameFree(dto.name, id);
    }
    if (dto.page_module_id !== undefined) {
      permission.page_module = await this.loadPage(dto.page_module_id);
    }

    this.permissionRepository.assign(permission, {
      ...(dto.name !== undefined && { name: dto.name }),
      ...(dto.display_name !== undefined && { displayName: dto.display_name }),
      ...(dto.description !== undefined && { description: dto.description }),
      ...(dto.resource !== undefined && { resource: dto.resource }),
      ...(dto.action !== undefined && { action: dto.action }),
      ...(dto.module !== undefined && { module: dto.module }),
      ...(dto.metadata !== undefined && { metadata: dto.metadata }),
    });
    await this.flush(permission.name);
    return this.findOne(id);
  }

  /**
   * Soft-deletes the permission. Roles that hold it stop having it at once. System
   * permissions are refused with 409: code depends on them.
   */
  async remove(id: string, deletedById: string): Promise<void> {
    const permission = await this.findOrFail(id);
    if (permission.isSystem) {
      throw new ConflictException(
        `"${permission.name}" is a system permission and cannot be deleted`,
      );
    }
    permission.deletedAt = new Date();
    permission.deletedBy = deletedById;
    await this.permissionRepository.getEntityManager().flush();
  }

  private async findOrFail(id: string): Promise<Permission> {
    const permission = await this.permissionRepository.findOne(
      { id },
      { populate: PERMISSION_POPULATE },
    );
    if (!permission) {
      throw new NotFoundException(`Permission ${id} not found`);
    }
    return permission;
  }

  // A page id in the body that does not exist is a bad request, not a missing resource.
  // null and undefined both mean no page.
  private async loadPage(
    pageId: string | null | undefined,
  ): Promise<PageModule | null> {
    if (!pageId) return null;
    const page = await this.permissionRepository
      .getEntityManager()
      .findOne(PageModule, { id: pageId }, { populate: ['module'] });
    if (!page) {
      throw new BadRequestException(`Page module ${pageId} not found`);
    }
    return page;
  }

  private async assertNameFree(name: string, exceptId?: string): Promise<void> {
    const existing =
      await this.permissionRepository.findByNameIncludingDeleted(name);
    if (existing && existing.id !== exceptId) {
      throw new ConflictException(
        existing.deletedAt
          ? `Permission name "${name}" belongs to a deleted permission and cannot be reused`
          : `Permission name "${name}" already exists`,
      );
    }
  }

  // The unique constraint still catches two requests racing past assertNameFree.
  private async flush(name: string): Promise<void> {
    try {
      await this.permissionRepository.getEntityManager().flush();
    } catch (error) {
      if (error instanceof UniqueConstraintViolationException) {
        throw new ConflictException(`Permission name "${name}" already exists`);
      }
      throw error;
    }
  }
}
