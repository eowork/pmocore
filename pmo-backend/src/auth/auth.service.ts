import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { EntityManager } from '@mikro-orm/core';
import { JwtPayload } from '../common/interfaces';
import { ActivityLogService } from '../activity-logs/activity-log.service';
import { ActivityAction } from '../activity-logs/activity-log.entity';
import { LoginDto, RegisterDto } from './dto';
import { VALID_MODULE_KEYS } from '../users/dto/permission-override.dto';
import {
  User,
  UserRole,
  Role,
  Permission,
  RolePermission,
  UserPermissionOverride,
  UserModuleAssignment,
  UserPillarAssignment,
  PasswordResetRequest,
  PageModule,
  UserPageAssignment,
  SystemModule,
} from '../database/entities';

/**
 * Module and page access sent with the user (login and /auth/me) for the frontend.
 *   module_assignments: the user's assignments to active system modules
 *     (user_module_assignments.system_module), one per module, in module order. Legacy ALL
 *     assignments have no system module and are not listed.
 *   page_routes: every active page of an active module, so the client can tell which page
 *     a path belongs to (longest route prefix).
 *   page_grants: per system module code, the codes of the pages granted to the user. Only
 *     modules with at least one page grant are listed; a module that is not listed is not
 *     restricted at page level. Page grants narrow access, they never widen it.
 *   page_permission_grants: per page code, the names of the permissions the user holds on
 *     that page through their roles (role_permissions -> permissions.page_module). Only
 *     active pages of active modules with at least one such permission are listed;
 *     soft-deleted permissions are left out.
 */
/** One of the user's module assignments, as sent with the user. */
export interface AuthModuleAssignment {
  /** user_module_assignments.id */
  id: string;
  /** system_modules.id */
  module_id: string;
  code: string;
  name: string;
  assigned_at: Date;
}

export interface PageAccess {
  module_assignments: AuthModuleAssignment[];
  page_routes: { code: string; route: string; module: string }[];
  page_grants: Record<string, string[]>;
  page_permission_grants: Record<string, string[]>;
}

// T-LDAP-JIT: the subset of LDAP directory attributes attemptLdapAuth returns on a
// successful bind, consumed by findOrCreateLdapUser to resolve/create the local account.
export interface LdapProfile {
  email?: string;
  firstName?: string;
  lastName?: string;
  // T-LDAP-ROOT (RF-6): the directory uid, preferred as the local username.
  uid?: string;
}

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);

  // T-LDAP-ROOT (RF-5/Step 6): non-fatal bind-only probe at boot so a wrong LDAP_URL / bind DN /
  // password surfaces in the logs immediately, not on the first user login. Never throws.
  onModuleInit(): void {
    const url = process.env.LDAP_URL || '';
    if (!url) return; // LDAP not configured — nothing to check (Directive 229).
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const ldap = require('ldapjs');
      const client = ldap.createClient({
        url,
        timeout: 5000,
        connectTimeout: 5000,
        tlsOptions: {
          rejectUnauthorized:
            (process.env.LDAP_TLS_REJECT_UNAUTHORIZED ?? 'true') === 'true',
        },
      });
      client.on('error', (err: any) => {
        this.logger.warn(
          `LDAP_STARTUP_FAIL: connect error — ${err?.message ?? err}`,
        );
      });
      client.bind(
        process.env.LDAP_BIND_DN || '',
        process.env.LDAP_BIND_PASSWORD || '',
        (err: any) => {
          if (err) {
            this.logger.warn(
              `LDAP_STARTUP_FAIL: bind failed — ${err?.message ?? err}`,
            );
          } else {
            this.logger.log('LDAP_STARTUP_OK: service-account bind succeeded');
          }
          client.unbind(() => {});
        },
      );
    } catch (err: any) {
      this.logger.warn(`LDAP_STARTUP_SKIPPED: ${err?.message ?? err}`);
    }
  }

  // PHASE BBCH (Track 6, R-377): CSU domain for LDAP-ready account provisioning. Enforced on
  // registration (new accounts) and on Google SSO; existing accounts are unaffected at login.
  static readonly ALLOWED_DOMAIN = 'carsu.edu.ph';

  constructor(
    private readonly em: EntityManager,
    private readonly jwtService: JwtService,
    private readonly activityLog: ActivityLogService,
  ) {}

  async validateUser(identifier: string, password: string): Promise<any> {
    const user = await this.em.findOne(User, {
      $or: [
        { email: { $ilike: identifier } },
        { username: { $ilike: identifier } },
      ],
    });

    if (!user) {
      // T-LDAP-JIT: no local row for this identifier — attempt LDAP directly. On a valid
      // bind, auto-provision (flag-gated) a dashboard-only account and continue. This is
      // what lets a valid CARSU user log in without being pre-created in the database.
      const ldapProfile = await this.attemptLdapAuth(identifier, password);

      if (!ldapProfile) {
        return null;
      }
      const provisioned = await this.findOrCreateLdapUser(ldapProfile);

      if (!provisioned || !provisioned.isActive) {
        return null;
      }
      this.logger.log(`LDAP_UNIFIED_SUCCESS: user_id=${provisioned.id}`);
      return {
        id: provisioned.id,
        email: provisioned.email,
        username: provisioned.username,
        password_hash: provisioned.passwordHash,
        is_active: provisioned.isActive,
        google_id: provisioned.googleId,
        failed_login_attempts: provisioned.failedLoginAttempts,
        account_locked_until: provisioned.accountLockedUntil,
        first_name: provisioned.firstName,
        last_name: provisioned.lastName,
        rank_level: provisioned.rankLevel,
        campus: provisioned.campus,
        must_change_password: provisioned.mustChangePassword,
        profile_completed: provisioned.profileCompleted,
      };
    }

    // Check if account is locked
    if (
      user.accountLockedUntil &&
      new Date(user.accountLockedUntil) > new Date()
    ) {
      this.logger.warn(
        `LOGIN_FAILURE: user_id=${user.id}, reason=ACCOUNT_LOCKED`,
      );
      return null;
    }

    // Check if account is active
    if (!user.isActive) {
      this.logger.warn(
        `LOGIN_FAILURE: user_id=${user.id}, reason=ACCOUNT_INACTIVE`,
      );
      return null;
    }

    // Accounts with no local password hash — route to LDAP if configured.
    // Covers both Google-only accounts (googleId set) and LDAP-provisioned accounts.
    if (!user.passwordHash || user.passwordHash === '') {
      const ldapProfile = await this.attemptLdapAuth(identifier, password);
      if (ldapProfile) {
        this.logger.log(`LDAP_UNIFIED_SUCCESS: user_id=${user.id}`);
        user.failedLoginAttempts = 0;
        user.accountLockedUntil = undefined;
        await this.em.flush();
        return {
          id: user.id,
          email: user.email,
          username: user.username,
          password_hash: user.passwordHash,
          is_active: user.isActive,
          google_id: user.googleId,
          failed_login_attempts: user.failedLoginAttempts,
          account_locked_until: user.accountLockedUntil,
          first_name: user.firstName,
          last_name: user.lastName,
          rank_level: user.rankLevel,
          campus: user.campus,
          must_change_password: user.mustChangePassword,
          profile_completed: user.profileCompleted,
        };
      }
      this.logger.warn(
        `LOGIN_FAILURE: user_id=${user.id}, reason=NO_LOCAL_PASSWORD_LDAP_FAIL`,
      );
      return null;
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      const attempts = (user.failedLoginAttempts ?? 0) + 1;
      user.failedLoginAttempts = attempts;
      if (attempts >= 5) {
        user.accountLockedUntil = new Date(Date.now() + 15 * 60 * 1000);
      }
      await this.em.flush();
      this.logger.warn(
        `LOGIN_FAILURE: user_id=${user.id}, reason=INVALID_PASSWORD`,
      );
      void this.activityLog.logAction(
        {
          sub: user.id,
          email: user.email ?? '',
          roles: [],
          is_superadmin: false,
        },
        ActivityAction.FAILED_LOGIN,
        'auth',
        user.id,
        { reason: 'INVALID_PASSWORD' },
      );
      return null;
    }

    // Reset failed attempts on success
    user.failedLoginAttempts = 0;
    user.accountLockedUntil = undefined;
    await this.em.flush();

    return {
      id: user.id,
      email: user.email,
      username: user.username,
      password_hash: user.passwordHash,
      is_active: user.isActive,
      google_id: user.googleId,
      failed_login_attempts: user.failedLoginAttempts,
      account_locked_until: user.accountLockedUntil,
      first_name: user.firstName,
      last_name: user.lastName,
      rank_level: user.rankLevel,
      campus: user.campus,
      must_change_password: user.mustChangePassword,
      profile_completed: user.profileCompleted,
    };
  }

  async register(dto: RegisterDto): Promise<{ message: string }> {
    if (dto.password !== dto.confirm_password) {
      throw new BadRequestException('Passwords do not match');
    }
    // PHASE BBCH (Track 6, R-377): LDAP readiness — restrict NEW accounts to the CSU domain.
    // Enforced at registration only (not login) so existing non-CSU accounts keep working,
    // honoring the standing "do not break existing authentication" constraint.
    const email = dto.email.trim().toLowerCase();
    if (!email.endsWith(`@${AuthService.ALLOWED_DOMAIN}`)) {
      throw new BadRequestException(
        `Only @${AuthService.ALLOWED_DOMAIN} accounts may be registered.`,
      );
    }
    // PHASE BBCH (Track 6, R-377): derive the LDAP-style username from the email local part
    // (e.g. mzalcantara@carsu.edu.ph → mzalcantara) so it matches the future sAMAccountName.
    const username = email.split('@')[0];
    // PR-A: raw SQL duplicate check — more reliable than ORM $or with as any cast
    const conn = this.em.getConnection();
    const dup = await conn.execute(
      `SELECT id FROM users WHERE (email = ? OR username = ?) AND deleted_at IS NULL LIMIT 1`,
      [email, username],
    );
    if (dup.length > 0) {
      throw new ConflictException('An account with this email already exists');
    }
    const nameParts = dto.full_name.trim().split(/\s+/);
    const firstName = nameParts[0];
    const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : '';
    const hash = await bcrypt.hash(dto.password, 10);
    const user = this.em.create(User, {
      username,
      email,
      passwordHash: hash,
      firstName,
      lastName,
      status: 'ACTIVE',
      isActive: true,
      // PHASE BBBC (Track 4): admin-created accounts must change the initial password at first login.
      mustChangePassword: true,
      metadata: {
        department: dto.department,
        position: dto.position,
        phone: dto.phone,
        userType: dto.user_type || 'CSU_PERSONNEL',
        userTypeOther: dto.user_type_other,
        registeredAt: new Date().toISOString(),
        registrationSource: 'admin-invite',
      },
    });
    // PR-A: catch PostgreSQL 23505 unique constraint violation (race condition guard)
    try {
      await this.em.persistAndFlush(user);
    } catch (err: any) {
      if (
        err?.code === '23505' ||
        (err?.message && (err.message as string).includes('unique constraint'))
      ) {
        throw new ConflictException(
          'An account with this email already exists',
        );
      }
      throw err;
    }
    // PHASE BBBA (BBBA-0b): NO automatic role assignment. New accounts are dashboard-only
    // (default-DENY) until an administrator grants a role + module access via Access Control.
    // (Superseded the ZG-A auto-Staff grant, which combined with default-ALLOW let any
    // registrant self-provision full Staff access.)
    await this.createDefaultPermissionOverrides(user.id);
    this.logger.log(
      `ADMIN_ACCOUNT_CREATE: email=${email}, username=${username}, status=ACTIVE, access=DASHBOARD_ONLY`,
    );
    return {
      message:
        'Account created. The user has dashboard-only access until an administrator grants module permissions.',
    };
  }

  async login(dto: LoginDto) {
    // ZA-1: Pre-check activation status — ACCOUNT_INACTIVE is distinct from INVALID_CREDENTIALS.
    const account = await this.em.findOne(
      User,
      {
        $or: [
          { email: { $ilike: dto.identifier } },
          { username: { $ilike: dto.identifier } },
        ],
      },
      { filters: false },
    );
    if (account && !account.isActive) {
      this.logger.warn(
        `LOGIN_FAILURE: user_id=${account.id}, reason=ACCOUNT_INACTIVE`,
      );
      throw new UnauthorizedException('ACCOUNT_INACTIVE');
    }

    const user = await this.validateUser(dto.identifier, dto.password);

    if (!user) {
      throw new UnauthorizedException('INVALID_CREDENTIALS');
    }

    // PHASE BBBG (Track 4): first-login detection + last-login tracking. `account` is the
    // managed User entity (same identity-map row validateUser flushed), so lastLoginAt is current.
    const isFirstLogin = !!account && !account.lastLoginAt;
    if (account) {
      account.lastLoginAt = new Date();
      await this.em.flush();
    }

    // Aggregate roles
    const userRoles = await this.em.find(
      UserRole,
      { userId: user.id },
      { filters: false },
    );
    const roleIds = userRoles.map((ur) => ur.roleId);
    const roleEntities =
      roleIds.length > 0
        ? await this.em.find(Role, { id: { $in: roleIds } })
        : [];
    const roleNameById = new Map(roleEntities.map((r) => [r.id, r.name]));
    const roles = userRoles
      .map((ur) => roleNameById.get(ur.roleId))
      .filter(Boolean) as string[];
    // PHASE BBBD (Track 1b): rank 10 = SuperAdmin authority IN ADDITION to the is_superadmin flag,
    // so a user designated "SuperAdmin (Rank 10)" in User Management is recognized as such (R-321).
    const is_superadmin =
      userRoles.some((ur) => ur.isSuperadmin) ||
      (user.rank_level != null && user.rank_level <= 10);

    // Aggregate permissions via role_permissions
    let permissions: string[] = [];
    if (roleIds.length > 0) {
      const rolePerms = await this.em.find(
        RolePermission,
        { roleId: { $in: roleIds } },
        { filters: false },
      );
      const permIds = Array.from(
        new Set(rolePerms.map((rp) => rp.permissionId)),
      );
      if (permIds.length > 0) {
        const permEntities = await this.em.find(Permission, {
          id: { $in: permIds },
        });
        permissions = Array.from(new Set(permEntities.map((p) => p.name)));
      }
    }

    // Module overrides
    const overrides = await this.em.find(
      UserPermissionOverride,
      { userId: user.id },
      { filters: false },
    );
    const module_overrides = overrides.reduce(
      (acc, o) => {
        acc[o.moduleKey] = o.canAccess;
        return acc;
      },
      {} as Record<string, boolean>,
    );
    // Pillar assignments
    let pillar_assignments: string[] = [];
    try {
      const pillars = await this.em.find(
        UserPillarAssignment,
        { userId: user.id },
        { filters: false },
      );
      pillar_assignments = pillars.map((p) => p.pillarType);
    } catch {
      this.logger.warn(
        `PILLAR_RBAC_UNAVAILABLE: defaulting to [] for user=${user.id}`,
      );
    }

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      roles,
      is_superadmin,
      campus: user.campus || undefined,
    };

    this.logger.log(
      `LOGIN_SUCCESS: user_id=${user.id}, superadmin=${is_superadmin}, first=${isFirstLogin}`,
    );
    void this.activityLog.logAction(
      payload,
      isFirstLogin ? ActivityAction.FIRST_LOGIN : ActivityAction.LOGIN,
      'auth',
      user.id,
    );

    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.id,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        roles,
        is_superadmin,
        permissions,
        module_overrides,
        pillar_assignments,
        ...(await this.buildPageAccess(user.id)),
        rank_level: user.rank_level,
        campus: user.campus,
        must_change_password: user.must_change_password,
        profile_completed: user.profile_completed,
        role: roles.length > 0 ? { name: roles[0] } : undefined,
      },
    };
  }

  /**
   * Per page code, the names of the permissions the user's roles grant on that page. Reads
   * role_permissions for the user's roles and keeps the permissions linked to an active page
   * of an active module (the default notDeleted filter drops soft-deleted permissions).
   */
  private async buildPagePermissionGrants(
    userId: string,
  ): Promise<Record<string, string[]>> {
    const userRoles = await this.em.find(UserRole, { userId });
    const roleIds = [...new Set(userRoles.map((ur) => ur.roleId))];
    if (roleIds.length === 0) return {};

    const rolePerms = await this.em.find(
      RolePermission,
      { roleId: { $in: roleIds } },
      { filters: false },
    );
    const permIds = [...new Set(rolePerms.map((rp) => rp.permissionId))];
    if (permIds.length === 0) return {};

    const perms = await this.em.find(
      Permission,
      {
        id: { $in: permIds },
        page_module: { is_active: true, module: { is_active: true } },
      },
      { populate: ['page_module'], orderBy: { name: 'ASC' } },
    );

    const grants: Record<string, string[]> = {};
    for (const perm of perms) {
      if (!perm.page_module) continue;
      (grants[perm.page_module.code] ??= []).push(perm.name);
    }
    return grants;
  }

  private async buildPageAccess(userId: string): Promise<PageAccess> {
    const [assignments, pages, grants, page_permission_grants] =
      await Promise.all([
        this.em.find(
          UserModuleAssignment,
          { userId, system_module: { is_active: true } },
          { populate: ['system_module'] },
        ),
        this.em.find(
          PageModule,
          { is_active: true, module: { is_active: true } },
          { populate: ['module'] },
        ),
        this.em.find(
          UserPageAssignment,
          { user_module_assignment: { userId } },
          { populate: ['page_module', 'page_module.module'] },
        ),
        this.buildPagePermissionGrants(userId),
      ]);

    const page_grants: Record<string, string[]> = {};
    for (const grant of grants) {
      const page = grant.page_module;
      (page_grants[page.module.code] ??= []).push(page.code);
    }

    // One per module (production may hold duplicate assignments; the earliest is kept), in
    // module order.
    const byModule = new Map<string, UserModuleAssignment>();
    for (const a of [...assignments].sort(
      (x, y) => x.assignedAt.getTime() - y.assignedAt.getTime(),
    )) {
      if (a.system_module && !byModule.has(a.system_module.id)) {
        byModule.set(a.system_module.id, a);
      }
    }
    const module_assignments = [...byModule.values()]
      .map((a) => ({ assignment: a, module: a.system_module as SystemModule }))
      .sort(
        (x, y) =>
          x.module.sort_order - y.module.sort_order ||
          x.module.name.localeCompare(y.module.name),
      )
      .map(({ assignment, module }) => ({
        id: assignment.id,
        module_id: module.id,
        code: module.code,
        name: module.name,
        assigned_at: assignment.assignedAt,
      }));

    return {
      module_assignments,
      page_permission_grants,
      page_routes: pages.map((p) => ({
        code: p.code,
        route: p.route,
        module: p.module.code,
      })),
      page_grants,
    };
  }

  async getProfile(userId: string) {
    const user = await this.em.findOne(User, { id: userId });
    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    // Roles (with id)
    const userRoles = await this.em.find(
      UserRole,
      { userId },
      { filters: false },
    );
    const roleIds = userRoles.map((ur) => ur.roleId);
    const roleEntities =
      roleIds.length > 0
        ? await this.em.find(Role, { id: { $in: roleIds } })
        : [];
    const roleById = new Map(roleEntities.map((r) => [r.id, r]));
    const rolesData = userRoles.map((ur) => ({
      id: ur.roleId,
      name: roleById.get(ur.roleId)?.name || '',
      is_superadmin: ur.isSuperadmin,
    }));

    // Permissions
    let permissions: string[] = [];
    if (roleIds.length > 0) {
      const rolePerms = await this.em.find(
        RolePermission,
        { roleId: { $in: roleIds } },
        { filters: false },
      );
      const permIds = Array.from(
        new Set(rolePerms.map((rp) => rp.permissionId)),
      );
      if (permIds.length > 0) {
        const permEntities = await this.em.find(Permission, {
          id: { $in: permIds },
        });
        permissions = Array.from(new Set(permEntities.map((p) => p.name)));
      }
    }

    // Module overrides
    const overrides = await this.em.find(
      UserPermissionOverride,
      { userId },
      { filters: false },
    );
    const module_overrides = overrides.reduce(
      (acc, o) => {
        acc[o.moduleKey] = o.canAccess;
        return acc;
      },
      {} as Record<string, boolean>,
    );
    // Pillar assignments
    let pillar_assignments: string[] = [];
    try {
      const pillars = await this.em.find(
        UserPillarAssignment,
        { userId },
        { filters: false },
      );
      pillar_assignments = pillars.map((p) => p.pillarType);
    } catch {
      this.logger.warn(
        `PILLAR_RBAC_UNAVAILABLE: defaulting to [] for user=${userId}`,
      );
    }

    const roles = rolesData.map((r) => ({ id: r.id, name: r.name }));

    return {
      id: user.id,
      email: user.email,
      username: user.username,
      first_name: user.firstName,
      last_name: user.lastName,
      avatar_url: user.avatarUrl,
      rank_level: user.rankLevel,
      campus: user.campus,
      // NNN-H: profile-page fields
      phone: user.phone,
      display_name: user.displayName,
      last_login_at: user.lastLoginAt,
      last_password_change_at: user.lastPasswordChangeAt,
      must_change_password: user.mustChangePassword,
      profile_completed: user.profileCompleted,
      position: user.metadata?.position,
      office: user.metadata?.office,
      // NNN-G: SSO-only accounts (Google, no local password) cannot change password
      is_sso: !!user.googleId && !user.passwordHash,
      roles,
      // PHASE BBBD (Track 1b): flag OR rank 10 (R-321).
      is_superadmin:
        rolesData.some((r) => r.is_superadmin) ||
        (user.rankLevel != null && user.rankLevel <= 10),
      permissions,
      module_overrides,
      pillar_assignments,
      ...(await this.buildPageAccess(userId)),
      role: roles.length > 0 ? { name: roles[0].name } : undefined,
    };
  }

  // NNN-G: authenticated self-service password change (distinct from public reset flow)
  async changePassword(
    userId: string,
    dto: {
      currentPassword: string;
      newPassword: string;
      confirmPassword: string;
    },
  ): Promise<{ message: string }> {
    if (!dto.currentPassword || !dto.newPassword || !dto.confirmPassword) {
      throw new BadRequestException('All password fields are required');
    }
    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException('New passwords do not match');
    }
    if (dto.newPassword.length < 8) {
      throw new BadRequestException(
        'New password must be at least 8 characters',
      );
    }
    const user = await this.em.findOne(User, { id: userId });
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    if (user.googleId && !user.passwordHash) {
      throw new BadRequestException(
        'Account uses Google Sign-In — password change is not available',
      );
    }
    const isValid = await bcrypt.compare(
      dto.currentPassword,
      user.passwordHash || '',
    );
    if (!isValid) {
      throw new BadRequestException('Current password is incorrect');
    }
    if (dto.newPassword === dto.currentPassword) {
      throw new BadRequestException(
        'New password must differ from the current password',
      );
    }
    user.passwordHash = await bcrypt.hash(dto.newPassword, 12);
    user.lastPasswordChangeAt = new Date();
    // PHASE BBBC (Track 4): clear the forced-change flag once the user sets their own password.
    user.mustChangePassword = false;
    await this.em.flush();
    this.logger.log(`PASSWORD_CHANGE: user_id=${userId}`);
    void this.activityLog.logAction(
      { sub: userId, email: user.email ?? '', roles: [], is_superadmin: false },
      ActivityAction.PASSWORD_CHANGE,
      'auth',
      userId,
    );
    return { message: 'Password changed successfully' };
  }

  // NNN-H + PHASE BBBD (Track 5): self-service profile update + onboarding completion.
  async updateProfile(
    userId: string,
    dto: {
      displayName?: string;
      phone?: string;
      position?: string;
      office?: string;
      campus?: string;
      profile_completed?: boolean;
    },
  ) {
    const user = await this.em.findOne(User, { id: userId });
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    // PHASE BBBG (Track 4): capture pre-state so PROFILE_COMPLETED fires only on the false→true transition.
    const wasProfileIncomplete = !user.profileCompleted;
    if (dto.displayName !== undefined) {
      user.displayName = dto.displayName?.trim() || undefined;
    }
    if (dto.phone !== undefined) {
      user.phone = dto.phone?.trim() || undefined;
    }
    if (dto.campus !== undefined) {
      user.campus = dto.campus?.trim() || undefined;
    }
    // PHASE BBBD (Track 5): position/office captured in metadata (no structured columns yet).
    if (dto.position !== undefined || dto.office !== undefined) {
      user.metadata = {
        ...(user.metadata || {}),
        ...(dto.position !== undefined
          ? { position: dto.position?.trim() }
          : {}),
        ...(dto.office !== undefined ? { office: dto.office?.trim() } : {}),
      };
    }
    if (dto.profile_completed !== undefined) {
      user.profileCompleted = dto.profile_completed;
    }
    await this.em.flush();
    this.logger.log(`PROFILE_UPDATE: user_id=${userId}`);
    const actor = {
      sub: userId,
      email: user.email ?? '',
      roles: [],
      is_superadmin: false,
    };
    void this.activityLog.logAction(
      actor,
      ActivityAction.PROFILE_UPDATE,
      'auth',
      userId,
    );
    // PHASE BBBG (Track 4): onboarding completion event (transition only).
    if (dto.profile_completed === true && wasProfileIncomplete) {
      void this.activityLog.logAction(
        actor,
        ActivityAction.PROFILE_COMPLETED,
        'auth',
        userId,
      );
    }
    return this.getProfile(userId);
  }

  async logout(userId: string): Promise<void> {
    this.logger.log(`LOGOUT: user_id=${userId}`);
    void this.activityLog.logAction(
      { sub: userId, email: '', roles: [], is_superadmin: false },
      ActivityAction.LOGOUT,
      'auth',
      userId,
    );
  }

  async createPasswordResetRequest(
    identifier: string,
    notes?: string,
  ): Promise<{ message: string }> {
    try {
      const entity = this.em.create(PasswordResetRequest, {
        identifier,
        notes: notes ?? undefined,
      });
      await this.em.persistAndFlush(entity);
      this.logger.log(`PASSWORD_RESET_REQUEST: identifier=${identifier}`);
      // PHASE BBBG (Track 4): audit the request. Public/unauthenticated — resolve the requester
      // best-effort so the activity log has a valid actor; skip the audit if no account matches.
      const requester = await this.em.findOne(
        User,
        {
          $or: [
            { email: { $ilike: identifier } },
            { username: { $ilike: identifier } },
          ],
        },
        { filters: false },
      );
      if (requester) {
        void this.activityLog.logAction(
          {
            sub: requester.id,
            email: requester.email ?? identifier,
            roles: [],
            is_superadmin: false,
          },
          ActivityAction.PASSWORD_RESET_REQUESTED,
          'password_reset',
          entity.id,
          { identifier },
        );
      }
    } catch (err) {
      this.logger.warn(
        `PASSWORD_RESET_REQUEST_FAILED: identifier=${identifier}, error=${err.message}`,
      );
    }
    return {
      message: 'Reset request submitted. An administrator will contact you.',
    };
  }

  // PHASE BBBA (BBBA-0b) parity: every newly created account gets an explicit
  // can_access=false row per module — default-DENY made explicit rather than implicit
  // (absence of a row also denies, but this makes the deny visible/auditable from creation).
  private async createDefaultPermissionOverrides(
    userId: string,
  ): Promise<void> {
    const overrides = VALID_MODULE_KEYS.map((moduleKey) =>
      this.em.create(UserPermissionOverride, {
        userId,
        moduleKey,
        canAccess: false,
      }),
    );
    await this.em.persistAndFlush(overrides);
  }

  // T-UNI: Programmatic LDAP auth for the unified login endpoint.
  // Called when an account has no local passwordHash (LDAP or SSO-only accounts).
  // Returns null immediately if LDAP_URL is not configured — no network call, no hang.
  private async attemptLdapAuth(
    username: string,
    password: string,
  ): Promise<LdapProfile | null> {
    const ldapUrl = process.env.LDAP_URL || '';
    if (!ldapUrl) return null;

    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const LdapAuth = require('ldapauth-fork');
    const auth = new LdapAuth({
      url: ldapUrl,
      bindDN: process.env.LDAP_BIND_DN || '',
      bindCredentials: process.env.LDAP_BIND_PASSWORD || '',
      searchBase: process.env.LDAP_SEARCH_BASE || '',
      // T-LDAP-ROOT (RF-7): default to the uid attribute — the real CSU directory is OpenLDAP/POSIX.
      searchFilter: process.env.LDAP_SEARCH_FILTER || '(uid={{username}})',
      tlsOptions: {
        rejectUnauthorized:
          (process.env.LDAP_TLS_REJECT_UNAUTHORIZED ?? 'true') === 'true',
      },
    });

    // LdapAuth is an EventEmitter and ldapjs re-emits connection failures on its
    // backoff timer, AFTER the authenticate callback has already run. An 'error'
    // event with no listener is fatal in Node ("Unhandled 'error' event"), which
    // took the whole API process down on every login attempt while the directory
    // was unreachable (e.g. EAI_AGAIN when the openldap container is not running).
    // Swallow it here: the authenticate callback below is the only path that
    // decides the outcome.
    auth.on('error', (err: any) => {
      this.logger.warn(
        `LDAP_CLIENT_ERROR: code=${err?.code ?? ''}, message=${err?.message ?? err}`,
      );
    });

    // T-LDAP-JIT: resolve the directory entry (not just a boolean) so the caller can
    // auto-provision from mail/givenName/sn/uid. Resolves null on any bind failure.
    return new Promise((resolve) => {
      let settled = false;
      const finish = (value: LdapProfile | null) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };

      auth.authenticate(username, password, (err: any, _user: any) => {
        try {
          auth.close(() => {});
        } catch {
          // close() can throw if the client never connected — outcome already decided.
        }
        if (err || !_user) {
          // T-LDAP-ROOT (RF-5): surface the reason so a 401 is diagnosable in the logs.
          this.logger.warn(
            `LDAP_AUTH_ERROR: name=${err?.name ?? 'NO_ENTRY'}, code=${err?.code ?? ''}, message=${err?.message ?? 'no matching directory entry / bad credentials'}`,
          );
          finish(null);
          return;
        }
        finish({
          email: _user.mail || _user.userPrincipalName,
          firstName: _user.givenName,
          lastName: _user.sn,
          uid: _user.uid,
        });
      });
    });
  }

  // T-LDAP-JIT: single source of truth for resolving an LDAP-authenticated identity to a
  // local User, shared by the unified login path (validateUser) and the /api/auth/ldap
  // strategy. Returns the existing local row if present; otherwise, when
  // LDAP_AUTO_PROVISION=true, auto-creates a dashboard-only (default-DENY) account. Returns
  // null when the domain gate fails, the account is soft-deleted, or auto-provisioning is
  // off and no row exists — callers then fail closed exactly as before.
  async findOrCreateLdapUser(profile: LdapProfile): Promise<User | null> {
    const email = (profile.email || '').trim().toLowerCase();
    if (!email) {
      this.logger.warn('LDAP_JIT_REJECT: reason=NO_EMAIL');
      return null;
    }
    // Defense-in-depth domain gate — mirrors register() and Google OAuth. Only CSU
    // institutional identities may auto-provision.
    if (!email.endsWith(`@${AuthService.ALLOWED_DOMAIN}`)) {
      this.logger.warn(
        `LDAP_JIT_REJECT: email=${email}, reason=DOMAIN_NOT_ALLOWED`,
      );
      return null;
    }

    const existing = await this.em.findOne(
      User,
      { email: { $ilike: email } },
      { filters: false },
    );
    if (existing) {
      if (existing.deletedAt) {
        this.logger.warn(
          `LDAP_JIT_REJECT: email=${email}, reason=ACCOUNT_DELETED`,
        );
        return null;
      }
      return existing;
    }

    // No local row. Only auto-create when the operator has explicitly enabled it.
    if ((process.env.LDAP_AUTO_PROVISION ?? 'false') !== 'true') {
      return null;
    }

    // T-LDAP-ROOT (RF-6): prefer the LDAP uid as the local username (what users type to log in),
    // falling back to the email local-part. Suffix on the rare collision (mirrors google.strategy).
    const localPart = email.split('@')[0];
    const base =
      profile.uid && profile.uid.trim()
        ? profile.uid.trim().toLowerCase()
        : localPart;
    let username = base;
    const taken = await this.em
      .getConnection()
      .execute(`SELECT 1 FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1`, [
        username,
      ]);
    if (taken.length > 0) {
      username = `${base}.${Date.now().toString().slice(-4)}`;
    }

    const newUser = this.em.create(User, {
      email,
      username,
      firstName: profile.firstName || localPart,
      lastName: profile.lastName || '',
      // LDAP-authenticated — never a local password (routing stays on the LDAP path).
      passwordHash: '',
      isActive: true,
      status: 'ACTIVE',
      // Route through onboarding like other new accounts.
      profileCompleted: false,
      metadata: {
        registrationSource: 'ldap',
        registeredAt: new Date().toISOString(),
      },
    });

    try {
      await this.em.persistAndFlush(newUser);
    } catch (err: any) {
      // Race: a concurrent login created the row between the lookup and this insert.
      if (
        err?.code === '23505' ||
        (err?.message && (err.message as string).includes('unique constraint'))
      ) {
        const raced = await this.em.findOne(
          User,
          { email: { $ilike: email } },
          { filters: false },
        );
        if (raced) return raced;
      }
      throw err;
    }

    // PHASE BBBA (BBBA-0b) parity: NO role, NO module assignment — dashboard-only,
    // default-DENY until an admin grants access via Access Control.
    await this.createDefaultPermissionOverrides(newUser.id);
    this.logger.log(
      `LDAP_AUTO_CREATED: user_id=${newUser.id}, email=${email}, access=DASHBOARD_ONLY`,
    );
    return newUser;
  }

  private async buildSsoTokenForUser(
    userId: string,
  ): Promise<{ access_token: string }> {
    const userRoles = await this.em.find(
      UserRole,
      { userId },
      { filters: false },
    );
    const roleIds = userRoles.map((ur) => ur.roleId);
    const roleEntities =
      roleIds.length > 0
        ? await this.em.find(Role, { id: { $in: roleIds } })
        : [];
    const roleNameById = new Map(roleEntities.map((r) => [r.id, r.name]));
    const roles = userRoles
      .map((ur) => roleNameById.get(ur.roleId))
      .filter(Boolean) as string[];
    const is_superadmin = userRoles.some((ur) => ur.isSuperadmin);

    const user = await this.em.findOne(User, { id: userId });
    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const payload: JwtPayload = {
      sub: userId,
      email: user.email,
      roles,
      // PHASE BBBD (Track 1b): flag OR rank 10 (R-321).
      is_superadmin:
        is_superadmin || (user.rankLevel != null && user.rankLevel <= 10),
      campus: user.campus || undefined,
    };

    return { access_token: this.jwtService.sign(payload) };
  }

  async loginWithLdapUser(userId: string): Promise<{ access_token: string }> {
    const token = await this.buildSsoTokenForUser(userId);
    this.logger.log(`LDAP_LOGIN_SUCCESS: user_id=${userId}`);
    return token;
  }

  async loginWithGoogleUser(userId: string): Promise<{ access_token: string }> {
    const token = await this.buildSsoTokenForUser(userId);
    this.logger.log(`GOOGLE_LOGIN_SUCCESS: user_id=${userId}`);
    return token;
  }
}
