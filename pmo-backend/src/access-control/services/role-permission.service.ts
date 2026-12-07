import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import {
  UniqueConstraintViolationException,
  type FilterQuery,
} from '@mikro-orm/postgresql';
import { Permission } from '../../database/entities/permission.entity';
import { Role } from '../../database/entities/role.entity';
import { RolePermission } from '../../database/entities/role-permission.entity';
import {
  createPaginatedResponse,
  type PaginatedResponse,
} from '../../common/dto';
import {
  CreateRolePermissionDto,
  QueryRolePermissionDto,
  RolePermissionResponseDto,
  UpdateRolePermissionDto,
} from '../dto';
import { RolePermissionRepository } from '../repository/role-permission.repository';

/**
 * Single links between a role and a permission (role_permissions), keyed by the pair. To
 * set a role's whole permission set at once, use PATCH /role with permission_ids.
 *
 * Links to a soft-deleted role or permission do not count anywhere (the auth payload skips
 * them), so they are hidden here as well and treated as not found.
 */
@Injectable()
export class RolePermissionService {
  constructor(
    @InjectRepository(RolePermission)
    private readonly linkRepository: RolePermissionRepository,
  ) {}

  private get em() {
    return this.linkRepository.getEntityManager();
  }

  async findAll(
    query: QueryRolePermissionDto,
  ): Promise<PaginatedResponse<RolePermissionResponseDto>> {
    const { page = 1, limit = 20 } = query;

    // Roles and permissions are small catalogs, so the live ones matching the filters are
    // resolved first and the links narrowed to them.
    const permissionWhere: FilterQuery<Permission> = {};
    if (query.permission_id) permissionWhere.id = query.permission_id;
    if (query.page_module_id || query.module_id) {
      permissionWhere.page_module = {
        ...(query.page_module_id && { id: query.page_module_id }),
        ...(query.module_id && { module: { id: query.module_id } }),
      };
    }
    const [roles, permissions] = await Promise.all([
      this.em.find(Role, query.role_id ? { id: query.role_id } : {}),
      this.em.find(Permission, permissionWhere, { populate: ['page_module'] }),
    ]);

    const [links, total] =
      roles.length > 0 && permissions.length > 0
        ? await this.linkRepository.findAllPaginated(
            query,
            roles.map((r) => r.id),
            permissions.map((p) => p.id),
          )
        : [[], 0];

    const roleById = new Map(roles.map((r) => [r.id, r]));
    const permissionById = new Map(permissions.map((p) => [p.id, p]));
    return createPaginatedResponse(
      links.map((link) =>
        RolePermissionResponseDto.fromEntity(
          link,
          roleById.get(link.roleId)!,
          permissionById.get(link.permissionId)!,
        ),
      ),
      total,
      page,
      limit,
    );
  }

  async findOne(
    roleId: string,
    permissionId: string,
  ): Promise<RolePermissionResponseDto> {
    const { link, role, permission } = await this.findOrFail(
      roleId,
      permissionId,
    );
    return RolePermissionResponseDto.fromEntity(link, role, permission);
  }

  /** 400 if the role or permission does not exist; 409 if the role already has it. */
  async create(
    dto: CreateRolePermissionDto,
    actorId: string,
  ): Promise<RolePermissionResponseDto> {
    const role = await this.loadRole(dto.role_id);
    const permission = await this.loadPermission(dto.permission_id);
    await this.assertNotLinked(role, permission);

    const link = this.linkRepository.create({
      roleId: role.id,
      permissionId: permission.id,
      createdBy: actorId,
    });
    this.em.persist(link);
    await this.flush(role, permission);
    return RolePermissionResponseDto.fromEntity(link, role, permission);
  }

  /**
   * Replaces the link's permission with another one for the same role. 400 if the new
   * permission does not exist; 409 if the role already has it.
   */
  async update(
    roleId: string,
    permissionId: string,
    dto: UpdateRolePermissionDto,
    actorId: string,
  ): Promise<RolePermissionResponseDto> {
    const { link, role, permission } = await this.findOrFail(
      roleId,
      permissionId,
    );
    if (dto.permission_id === permission.id) {
      return RolePermissionResponseDto.fromEntity(link, role, permission);
    }

    const next = await this.loadPermission(dto.permission_id);
    await this.assertNotLinked(role, next);

    // The permission is part of the primary key, so the link is replaced, not updated.
    this.em.remove(link);
    const replacement = this.linkRepository.create({
      roleId: role.id,
      permissionId: next.id,
      createdBy: actorId,
    });
    this.em.persist(replacement);
    await this.flush(role, next);
    return RolePermissionResponseDto.fromEntity(replacement, role, next);
  }

  /** Takes the permission away from the role. */
  async remove(roleId: string, permissionId: string): Promise<void> {
    const { link } = await this.findOrFail(roleId, permissionId);
    await this.em.remove(link).flush();
  }

  private async findOrFail(
    roleId: string,
    permissionId: string,
  ): Promise<{ link: RolePermission; role: Role; permission: Permission }> {
    const [link, role, permission] = await Promise.all([
      this.linkRepository.findLink(roleId, permissionId),
      this.em.findOne(Role, { id: roleId }),
      this.em.findOne(
        Permission,
        { id: permissionId },
        { populate: ['page_module'] },
      ),
    ]);
    if (!link || !role || !permission) {
      throw new NotFoundException(
        `Role ${roleId} does not have permission ${permissionId}`,
      );
    }
    return { link, role, permission };
  }

  // Ids in the body that do not exist are a bad request, not a missing resource.
  private async loadRole(id: string): Promise<Role> {
    const role = await this.em.findOne(Role, { id });
    if (!role) throw new BadRequestException(`Role ${id} not found`);
    return role;
  }

  private async loadPermission(id: string): Promise<Permission> {
    const permission = await this.em.findOne(
      Permission,
      { id },
      { populate: ['page_module'] },
    );
    if (!permission) {
      throw new BadRequestException(`Permission ${id} not found`);
    }
    return permission;
  }

  private async assertNotLinked(
    role: Role,
    permission: Permission,
  ): Promise<void> {
    if (await this.linkRepository.findLink(role.id, permission.id)) {
      throw this.duplicate(role, permission);
    }
  }

  // The primary key still catches two requests racing past assertNotLinked.
  private async flush(role: Role, permission: Permission): Promise<void> {
    try {
      await this.em.flush();
    } catch (error) {
      if (error instanceof UniqueConstraintViolationException) {
        throw this.duplicate(role, permission);
      }
      throw error;
    }
  }

  private duplicate(role: Role, permission: Permission): ConflictException {
    return new ConflictException(
      `Role "${role.name}" already has permission "${permission.name}"`,
    );
  }
}
