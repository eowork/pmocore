import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { UniqueConstraintViolationException } from '@mikro-orm/postgresql';
import { Permission } from '../../database/entities/permission.entity';
import { Role } from '../../database/entities/role.entity';
import { RolePermission } from '../../database/entities/role-permission.entity';
import {
  createPaginatedResponse,
  type PaginatedResponse,
} from '../../common/dto';
import {
  CreateRoleDto,
  isProtectedRole,
  QueryRoleDto,
  RoleResponseDto,
  UpdateRoleDto,
} from '../dto';
import { RoleRepository } from '../repository/role.repository';

/**
 * Roles and the permissions they hold (role_permissions). Roles are soft-deleted
 * (deletedAt). Built-in roles are matched by name in @Roles() and elsewhere, so they and
 * is_system roles cannot be renamed or deleted.
 */
@Injectable()
export class RoleService {
  constructor(
    @InjectRepository(Role)
    private readonly roleRepository: RoleRepository,
  ) {}

  async findAll(
    query: QueryRoleDto,
  ): Promise<PaginatedResponse<RoleResponseDto>> {
    const { page = 1, limit = 20 } = query;
    const [roles, total] = await this.roleRepository.findAllPaginated(query);
    return createPaginatedResponse(
      await this.toResponses(roles),
      total,
      page,
      limit,
    );
  }

  async findOne(id: string): Promise<RoleResponseDto> {
    const [response] = await this.toResponses([await this.findOrFail(id)]);
    return response;
  }

  /**
   * 400 if a permission does not exist; 409 if the name is taken (ignoring case, deleted
   * roles included). The role and its permissions are saved in one transaction.
   */
  async create(dto: CreateRoleDto, actorId: string): Promise<RoleResponseDto> {
    await this.assertNameFree(dto.name);
    const permissionIds = await this.loadPermissionIds(dto.permission_ids);

    // role_permissions has no ORM relation to roles, so the unit of work would not order
    // the inserts; the role is flushed first, inside the same transaction as its links.
    const roleId = await this.translateUniqueViolation(dto.name, () =>
      this.roleRepository.getEntityManager().transactional(async (tx) => {
        const role = tx.create(Role, {
          name: dto.name,
          displayName: dto.display_name ?? null,
          description: dto.description ?? null,
          rank: dto.rank ?? null,
          isSystem: false,
          createdBy: actorId,
          updatedBy: actorId,
        });
        await tx.persist(role).flush();
        for (const permissionId of permissionIds) {
          tx.create(RolePermission, {
            roleId: role.id,
            permissionId,
            createdBy: actorId,
          });
        }
        return role.id;
      }),
    );
    return this.findOne(roleId);
  }

  /**
   * Only the fields sent change; permission_ids replaces the role's permissions. 400 if a
   * protected role is renamed or a permission does not exist; 409 if the new name is taken.
   */
  async update(
    id: string,
    dto: UpdateRoleDto,
    actorId: string,
  ): Promise<RoleResponseDto> {
    const role = await this.findOrFail(id);

    if (dto.name !== undefined && dto.name !== role.name) {
      if (isProtectedRole(role)) {
        throw new BadRequestException(
          `"${role.name}" is a built-in role; its name cannot change`,
        );
      }
      await this.assertNameFree(dto.name, id);
    }

    if (dto.permission_ids !== undefined) {
      await this.replacePermissions(
        role,
        await this.loadPermissionIds(dto.permission_ids),
        actorId,
      );
    }

    this.roleRepository.assign(role, {
      ...(dto.name !== undefined && { name: dto.name }),
      ...(dto.display_name !== undefined && { displayName: dto.display_name }),
      ...(dto.description !== undefined && { description: dto.description }),
      ...(dto.rank !== undefined && { rank: dto.rank }),
      updatedBy: actorId,
    });
    await this.flush(role.name);
    return this.findOne(id);
  }

  /**
   * Soft-deletes the role. 409 for built-in and system roles, and for roles users still
   * hold: remove the role from those users first.
   */
  async remove(id: string, actorId: string): Promise<void> {
    const role = await this.findOrFail(id);
    if (isProtectedRole(role)) {
      throw new ConflictException(
        `"${role.name}" is a built-in role and cannot be deleted`,
      );
    }
    const userCount =
      (await this.roleRepository.countUsersByRole([id])).get(id) ?? 0;
    if (userCount > 0) {
      throw new ConflictException(
        `Role "${role.name}" is held by ${userCount} user(s); remove it from them before deleting it`,
      );
    }
    role.deletedAt = new Date();
    role.deletedBy = actorId;
    role.updatedBy = actorId;
    await this.roleRepository.getEntityManager().flush();
  }

  private async findOrFail(id: string): Promise<Role> {
    const role = await this.roleRepository.findOne({ id });
    if (!role) {
      throw new NotFoundException(`Role ${id} not found`);
    }
    return role;
  }

  /** 400 listing any id that is not a live permission. */
  private async loadPermissionIds(
    ids: string[] | undefined,
  ): Promise<string[]> {
    if (!ids || ids.length === 0) return [];
    const found = await this.roleRepository
      .getEntityManager()
      .find(Permission, { id: { $in: ids } }, { fields: ['id'] });
    const foundIds = new Set(found.map((p) => p.id));
    const missing = ids.filter((id) => !foundIds.has(id));
    if (missing.length > 0) {
      throw new BadRequestException(
        `Permission(s) not found: ${missing.join(', ')}`,
      );
    }
    return ids;
  }

  /**
   * Makes the role hold exactly these permissions. Links to soft-deleted permissions are
   * left alone: they do not count, and keeping them preserves history.
   */
  private async replacePermissions(
    role: Role,
    permissionIds: string[],
    actorId: string,
  ): Promise<void> {
    const em = this.roleRepository.getEntityManager();
    const wanted = new Set(permissionIds);
    const current = await em.find(RolePermission, { roleId: role.id });
    const live = new Set(
      (
        await em.find(
          Permission,
          { id: { $in: current.map((c) => c.permissionId) } },
          { fields: ['id'] },
        )
      ).map((p) => p.id),
    );

    for (const link of current) {
      if (live.has(link.permissionId) && !wanted.has(link.permissionId)) {
        em.remove(link);
      }
    }
    const held = new Set(current.map((c) => c.permissionId));
    for (const permissionId of wanted) {
      if (!held.has(permissionId)) {
        em.persist(
          em.create(RolePermission, {
            roleId: role.id,
            permissionId,
            createdBy: actorId,
          }),
        );
      }
    }
  }

  private async assertNameFree(name: string, exceptId?: string): Promise<void> {
    const existing = await this.roleRepository.findByNameIncludingDeleted(name);
    if (existing && existing.id !== exceptId) {
      throw new ConflictException(
        existing.deletedAt
          ? `Role name "${existing.name}" belongs to a deleted role and cannot be reused`
          : `Role name "${existing.name}" already exists`,
      );
    }
  }

  // The unique constraint still catches two requests racing past assertNameFree.
  private flush(name: string): Promise<void> {
    return this.translateUniqueViolation(name, () =>
      this.roleRepository.getEntityManager().flush(),
    );
  }

  private async translateUniqueViolation<T>(
    name: string,
    work: () => Promise<T>,
  ): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (error instanceof UniqueConstraintViolationException) {
        throw new ConflictException(`Role name "${name}" already exists`);
      }
      throw error;
    }
  }

  private async toResponses(roles: Role[]): Promise<RoleResponseDto[]> {
    const ids = roles.map((r) => r.id);
    const [permissions, userCounts] = await Promise.all([
      this.roleRepository.findPermissionsByRole(ids),
      this.roleRepository.countUsersByRole(ids),
    ]);
    return roles.map((role) =>
      RoleResponseDto.fromEntity(
        role,
        permissions.get(role.id) ?? [],
        userCounts.get(role.id) ?? 0,
      ),
    );
  }
}
