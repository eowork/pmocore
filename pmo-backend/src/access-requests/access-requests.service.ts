import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { EntityManager } from '@mikro-orm/core';
import {
  AccessRequest,
  PageModule,
  SystemModule,
  User,
  UserModuleAssignment,
  UserPageAssignment,
} from '../database/entities';
import { UsersService } from '../users/users.service';
import { SetPermissionOverrideDto } from '../users/dto';
import { CreateAccessRequestDto, DecideAccessRequestDto } from './dto';
import { JwtPayload } from '../common/interfaces';
import { ACCESS_REQUEST_MODULE_VALUES, ModuleType } from '../common/enums';
import { legacyModuleForSystemCode } from '../common/utils/legacy-module-type';
import { ActivityLogService } from '../activity-logs/activity-log.service';
import { ActivityAction } from '../activity-logs/activity-log.entity';

// Best-effort mapping from the fine-grained access-request module key to the
// coarser ModuleType bucket used by user_module_assignments (the legacy Admin
// "responsibility scope" table — superseded by user_permission_overrides for actual
// authorization, but still populated/displayed via users/access-[id].vue's Module
// Scope tab). contractors/funding_sources/users have no ModuleType equivalent and
// are intentionally left unmapped.
const MODULE_TYPE_BY_ACCESS_MODULE: Partial<Record<string, ModuleType>> = {
  coi: ModuleType.CONSTRUCTION,
  repairs: ModuleType.REPAIR,
  university_operations: ModuleType.OPERATIONS,
  'university-operations-physical': ModuleType.OPERATIONS,
  'university-operations-financial': ModuleType.OPERATIONS,
};

// Onboarding convenience (PoLP): approving only the PARENT 'university_operations' key
// leaves both pillar sub-pages unreachable — physical/index.vue and its financial
// counterpart gate their own canEditData()/canApprove() on these SUB-module keys
// specifically (never the parent), and a user with zero pillar assignments is
// redirected away entirely by hasAnyPillarAccess(). Without this, approving the
// self-service onboarding request (which only ever targets the parent key — see
// ACCESS_REQUEST_MODULE_OPTIONS) would still leave the user unable to see anything,
// forcing the admin through 2 more manual grants + 4 pillar checkboxes every time.
const UNIVERSITY_OPERATIONS_SUBMODULES = [
  'university-operations-physical',
  'university-operations-financial',
];
const ALL_PILLAR_TYPES = [
  'HIGHER_EDUCATION',
  'ADVANCED_EDUCATION',
  'RESEARCH',
  'TECHNICAL_ADVISORY',
];

// System modules users may request pages of themselves. The administrative modules are
// granted explicitly by an admin (user module and page assignments).
const SELF_REQUESTABLE_MODULES = ['operations', 'construction'];

/**
 * PHASE BBBA (BBBA-3c) — self-service access requests.
 *
 * Page requests (requested_pages set) name a system module and some of its pages. Approving
 * one assigns the user the module and grants the approved pages (granted_pages); revoking
 * removes exactly those page grants. Legacy level requests (requested_level set) keep the
 * permission-override flow below.
 * Approval lifts default-DENY by writing a `user_permission_overrides` grant via UsersService.
 */
@Injectable()
export class AccessRequestsService {
  private readonly logger = new Logger(AccessRequestsService.name);

  constructor(
    private readonly em: EntityManager,
    private readonly usersService: UsersService,
    private readonly activityLog: ActivityLogService,
  ) {}

  async create(userId: string, dto: CreateAccessRequestDto) {
    const requestedPages = dto.requested_pages ?? [];
    if (requestedPages.length > 0) {
      if (dto.requested_level) {
        throw new BadRequestException(
          'requested_level does not apply to page requests.',
        );
      }
      await this.assertRequestablePages(dto.requested_module, requestedPages);
    } else {
      if (!ACCESS_REQUEST_MODULE_VALUES.includes(dto.requested_module)) {
        throw new BadRequestException(
          'Choose at least one page of the module (requested_pages).',
        );
      }
      if (!dto.requested_level) {
        throw new BadRequestException(
          'requested_level is required for this module.',
        );
      }
    }

    const existing = await this.em.findOne(AccessRequest, {
      userId,
      requestedModule: dto.requested_module,
      status: 'PENDING',
    });
    if (existing) {
      throw new ConflictException(
        'You already have a pending request for this module.',
      );
    }

    const entity = this.em.create(AccessRequest, {
      userId,
      requestedModule: dto.requested_module,
      requestedPages,
      requestedLevel: requestedPages.length > 0 ? null : dto.requested_level,
      justification: dto.justification ?? undefined,
      status: 'PENDING',
    });
    await this.em.persistAndFlush(entity);
    this.logger.log(
      `ACCESS_REQUEST_CREATED: user=${userId}, module=${dto.requested_module}, ${requestedPages.length > 0 ? `pages=${requestedPages.join(',')}` : `level=${dto.requested_level}`}`,
    );
    void this.activityLog.logAction(
      await this.actorFor(userId),
      ActivityAction.ACCESS_REQUEST,
      'access_request',
      entity.id,
      requestedPages.length > 0
        ? { module: dto.requested_module, pages: requestedPages }
        : { module: dto.requested_module, level: dto.requested_level },
    );
    return this.toDto(entity);
  }

  async listPending() {
    const rows = await this.em.find(
      AccessRequest,
      { status: 'PENDING' },
      { orderBy: { requestedAt: 'ASC' } },
    );
    return this.enrich(rows);
  }

  // PHASE BBBF (Track 4): admin list with status/search/date filters.
  async list(filters: {
    status?: string;
    q?: string;
    from?: string;
    to?: string;
  }) {
    const where: Record<string, any> = {};
    if (filters.status && filters.status !== 'ALL')
      where.status = filters.status;
    if (filters.from || filters.to) {
      where.requestedAt = {};
      if (filters.from) where.requestedAt.$gte = new Date(filters.from);
      if (filters.to)
        where.requestedAt.$lte = new Date(`${filters.to}T23:59:59`);
    }
    const rows = await this.em.find(AccessRequest, where, {
      orderBy: { requestedAt: 'DESC' },
    });
    let enriched = await this.enrich(rows);
    if (filters.q) {
      const q = filters.q.toLowerCase();
      enriched = enriched.filter((r: any) =>
        [
          r.requested_module,
          r.requested_level,
          ...(r.requested_pages ?? []),
          r.status,
          r.user?.email,
          `${r.user?.first_name ?? ''} ${r.user?.last_name ?? ''}`,
        ]
          .filter(Boolean)
          .some((s: string) => s.toLowerCase().includes(q)),
      );
    }
    return enriched;
  }

  // PHASE BBBF (Track 4): bulk approve/deny (skips non-pending; atomic per row, audited via decide()).
  // No granted_pages is passed, so approving a page request grants every requested page.
  async bulkDecide(
    ids: string[],
    dto: {
      decision: 'APPROVE' | 'DENY';
      granted_level?: string;
      decision_note?: string;
    },
    admin: JwtPayload,
  ): Promise<{ approved: number; denied: number; skipped: number }> {
    let approved = 0;
    let denied = 0;
    let skipped = 0;
    for (const id of ids) {
      try {
        const req = await this.em.findOne(AccessRequest, { id });
        if (!req || req.status !== 'PENDING') {
          skipped++;
          continue;
        }
        await this.decide(
          id,
          {
            decision: dto.decision,
            granted_level: dto.granted_level,
            decision_note: dto.decision_note,
          } as DecideAccessRequestDto,
          admin,
        );
        if (dto.decision === 'APPROVE') approved++;
        else denied++;
      } catch {
        skipped++;
      }
    }
    return { approved, denied, skipped };
  }

  // PHASE BBBF (Track 4): bulk archive already-decided requests (declutters the queue).
  async bulkArchive(
    ids: string[],
    admin: JwtPayload,
  ): Promise<{ archived: number }> {
    let archived = 0;
    for (const id of ids) {
      const req = await this.em.findOne(AccessRequest, { id });
      if (req && (req.status === 'APPROVED' || req.status === 'DENIED')) {
        req.status = 'ARCHIVED';
        req.decidedBy = req.decidedBy ?? admin.sub;
        archived++;
      }
    }
    await this.em.flush();
    this.logger.log(
      `ACCESS_REQUEST_BULK_ARCHIVE: count=${archived}, by=${admin.sub}`,
    );
    return { archived };
  }

  async countPending(): Promise<{ count: number }> {
    const count = await this.em.count(AccessRequest, { status: 'PENDING' });
    return { count };
  }

  async mine(userId: string) {
    const rows = await this.em.find(
      AccessRequest,
      { userId },
      { orderBy: { requestedAt: 'DESC' } },
    );
    return rows.map((r) => this.toDto(r));
  }

  async decide(id: string, dto: DecideAccessRequestDto, admin: JwtPayload) {
    const req = await this.em.findOne(AccessRequest, { id });
    if (!req) {
      throw new NotFoundException('Access request not found');
    }
    if (req.status !== 'PENDING') {
      throw new BadRequestException('This request has already been decided.');
    }
    const isPageRequest = req.requestedPages.length > 0;
    if (dto.granted_pages && (dto.decision !== 'APPROVE' || !isPageRequest)) {
      throw new BadRequestException(
        'granted_pages applies only when approving a page request.',
      );
    }

    if (dto.decision === 'APPROVE' && isPageRequest) {
      const granted = this.resolveGrantedPages(req, dto.granted_pages);
      await this.grantPages(req, granted, admin.sub);
      req.status = 'APPROVED';
      req.grantedPages = granted;
    } else if (dto.decision === 'APPROVE') {
      // Lift default-DENY for the module AND set the per-module CRUD level (BBBC Track 8a).
      const level = dto.granted_level ?? req.requestedLevel;
      const grantDto = {
        module_key: req.requestedModule,
        can_access: true,
        granted_level: level,
      } as SetPermissionOverrideDto;
      await this.usersService.setPermissionOverride(
        req.userId,
        grantDto,
        admin.sub,
      );

      // PoLP onboarding auto-provision — see UNIVERSITY_OPERATIONS_SUBMODULES comment.
      // Only touches a sub-module that has NO active override yet, so it can never
      // downgrade a level an admin already granted manually (e.g. financial already
      // upgraded to Contributor stays untouched). Both start at Viewer, never higher —
      // an admin still upgrades them explicitly via users/access-[id].vue.
      if (req.requestedModule === 'university_operations') {
        const existingOverrides =
          await this.usersService.getPermissionOverrides(req.userId);
        for (const subModuleKey of UNIVERSITY_OPERATIONS_SUBMODULES) {
          const existing = existingOverrides.find(
            (o) => o.module_key === subModuleKey,
          );
          if (existing?.can_access) continue;
          await this.usersService.setPermissionOverride(
            req.userId,
            {
              module_key: subModuleKey,
              can_access: true,
              granted_level: 'Viewer',
            } as SetPermissionOverrideDto,
            admin.sub,
          );
        }
        for (const pillarType of ALL_PILLAR_TYPES) {
          await this.usersService.assignPillar(
            req.userId,
            pillarType,
            admin.sub,
          );
        }
      }

      // Best-effort sync of the legacy user_module_assignments table — see
      // MODULE_TYPE_BY_ACCESS_MODULE comment. Not the source of authorization truth
      // (that's the override above), so a mapping miss or an already-existing
      // assignment (ConflictException, e.g. user already holds broader 'ALL') must
      // never fail the approval itself.
      const mappedModuleType =
        MODULE_TYPE_BY_ACCESS_MODULE[req.requestedModule];
      if (mappedModuleType) {
        try {
          await this.usersService.assignModule(
            req.userId,
            mappedModuleType,
            admin.sub,
          );
        } catch (err) {
          if (!(err instanceof ConflictException)) {
            this.logger.warn(
              `ACCESS_REQUEST_MODULE_ASSIGN_SYNC_FAILED: user=${req.userId}, module=${mappedModuleType}, id=${id} — ${(err as Error).message}`,
            );
          }
        }
      }

      req.status = 'APPROVED';
      req.grantedLevel = level ?? undefined;
    } else {
      req.status = 'DENIED';
    }
    req.decisionNote = dto.decision_note ?? undefined;
    req.decidedBy = admin.sub;
    req.decidedAt = new Date();
    await this.em.flush();

    this.logger.log(
      `ACCESS_REQUEST_DECIDED: id=${id}, decision=${dto.decision}, module=${req.requestedModule}, by=${admin.sub}`,
    );
    void this.activityLog.logAction(
      admin,
      dto.decision === 'APPROVE'
        ? ActivityAction.ACCESS_APPROVE
        : ActivityAction.ACCESS_REJECT,
      'access_request',
      req.id,
      {
        target_user: req.userId,
        module: req.requestedModule,
        ...(isPageRequest
          ? { granted_pages: req.grantedPages ?? [] }
          : { granted_level: req.grantedLevel }),
      },
    );
    return this.toDto(req);
  }

  // PHASE BBBG (Track 2): revoke a granted request — removes the live permission override
  // (the actual access) AND marks the request REVOKED, so history stays visible and auditable.
  async revoke(id: string, admin: JwtPayload, note?: string) {
    const req = await this.em.findOne(AccessRequest, { id });
    if (!req) {
      throw new NotFoundException('Access request not found');
    }
    if (req.status !== 'APPROVED') {
      throw new BadRequestException('Only approved requests can be revoked.');
    }

    if (req.requestedPages.length > 0) {
      await this.revokePages(req);
      return this.finishRevoke(req, admin, note);
    }

    // Remove the granting override (the source of access). Tolerate an already-removed
    // override (admin may have cleared it directly) so the status still flips to REVOKED.
    try {
      await this.usersService.removePermissionOverride(
        req.userId,
        req.requestedModule,
        admin.sub,
      );
    } catch (err) {
      this.logger.warn(
        `ACCESS_REQUEST_REVOKE: override already absent for user=${req.userId} module=${req.requestedModule} — ${(err as Error).message}`,
      );
    }

    // Mirror of decide()'s PoLP auto-provision: pull back a sub-module ONLY if it's
    // still at the auto-granted 'Viewer' baseline — an admin who deliberately upgraded
    // it afterward (Contributor+) made that call independently of this request, and
    // revoking the parent must not silently undo it. Pillars only come off if
    // 'university-operations-physical' itself is actually being removed here; if it
    // was preserved (upgraded), the pillars it depends on must stay too, or that
    // preserved access gets redirected away by hasAnyPillarAccess() for nothing.
    if (req.requestedModule === 'university_operations') {
      const existingOverrides = await this.usersService.getPermissionOverrides(
        req.userId,
      );
      let physicalStillActive = false;
      for (const subModuleKey of UNIVERSITY_OPERATIONS_SUBMODULES) {
        const existing = existingOverrides.find(
          (o) => o.module_key === subModuleKey,
        );
        if (!existing?.can_access) continue;
        if (existing.granted_level !== 'Viewer') {
          if (subModuleKey === 'university-operations-physical') {
            physicalStillActive = true;
          }
          continue;
        }
        try {
          await this.usersService.removePermissionOverride(
            req.userId,
            subModuleKey,
            admin.sub,
          );
        } catch (err) {
          if (!(err instanceof NotFoundException)) {
            this.logger.warn(
              `ACCESS_REQUEST_SUBMODULE_REVOKE_FAILED: user=${req.userId}, module=${subModuleKey}, id=${id} — ${(err as Error).message}`,
            );
          }
        }
      }
      if (!physicalStillActive) {
        for (const pillarType of ALL_PILLAR_TYPES) {
          await this.usersService.revokePillar(
            req.userId,
            pillarType,
            admin.sub,
          );
        }
      }
    }

    // Mirror of decide()'s best-effort user_module_assignments sync: only drop the
    // coarse ModuleType bucket if no OTHER live override for this user still maps to
    // it (e.g. a separate 'university-operations-financial' grant must keep the
    // OPERATIONS bucket even though this 'university_operations' one was revoked).
    const mappedModuleType = MODULE_TYPE_BY_ACCESS_MODULE[req.requestedModule];
    if (mappedModuleType) {
      const remaining = await this.usersService.getPermissionOverrides(
        req.userId,
      );
      const stillHasBucket = remaining.some(
        (o) =>
          o.can_access &&
          o.module_key !== req.requestedModule &&
          MODULE_TYPE_BY_ACCESS_MODULE[o.module_key] === mappedModuleType,
      );
      if (!stillHasBucket) {
        try {
          await this.usersService.removeModuleAssignment(
            req.userId,
            mappedModuleType,
            admin.sub,
          );
        } catch (err) {
          if (!(err instanceof NotFoundException)) {
            this.logger.warn(
              `ACCESS_REQUEST_MODULE_ASSIGN_REVOKE_SYNC_FAILED: user=${req.userId}, module=${mappedModuleType}, id=${id} — ${(err as Error).message}`,
            );
          }
        }
      }
    }

    return this.finishRevoke(req, admin, note);
  }

  private async finishRevoke(
    req: AccessRequest,
    admin: JwtPayload,
    note?: string,
  ) {
    req.status = 'REVOKED';
    req.decisionNote = note ?? req.decisionNote ?? undefined;
    req.decidedBy = admin.sub;
    req.decidedAt = new Date();
    await this.em.flush();

    this.logger.log(
      `ACCESS_REQUEST_REVOKED: id=${req.id}, module=${req.requestedModule}, by=${admin.sub}`,
    );
    void this.activityLog.logAction(
      admin,
      ActivityAction.ACCESS_REVOKED,
      'access_request',
      req.id,
      {
        target_user: req.userId,
        module: req.requestedModule,
        ...(req.grantedPages && { revoked_pages: req.grantedPages }),
      },
    );
    return this.toDto(req);
  }

  // PHASE BBBG (Track 2): reopen a DENIED/REVOKED request back to PENDING so it is re-decidable.
  // No access is granted here — a subsequent decide() re-applies the override (and is audited there).
  async reopen(id: string, admin: JwtPayload) {
    const req = await this.em.findOne(AccessRequest, { id });
    if (!req) {
      throw new NotFoundException('Access request not found');
    }
    if (
      req.status !== 'DENIED' &&
      req.status !== 'REVOKED' &&
      req.status !== 'EXPIRED'
    ) {
      throw new BadRequestException(
        'Only denied, revoked, or expired requests can be reopened.',
      );
    }
    req.status = 'PENDING';
    req.grantedPages = null;
    req.decisionNote = undefined;
    req.decidedBy = undefined;
    req.decidedAt = undefined;
    await this.em.flush();
    this.logger.log(`ACCESS_REQUEST_REOPENED: id=${id}, by=${admin.sub}`);
    void this.activityLog.logAction(
      admin,
      ActivityAction.ACCESS_REOPENED,
      'access_request',
      req.id,
      { target_user: req.userId, module: req.requestedModule },
    );
    return this.toDto(req);
  }

  // PHASE BBBG (Track 2): user cancels their own pending request (PENDING → CANCELLED).
  async cancel(id: string, userId: string) {
    const req = await this.em.findOne(AccessRequest, { id });
    if (!req) {
      throw new NotFoundException('Access request not found');
    }
    if (req.userId !== userId) {
      throw new BadRequestException('You can only cancel your own requests.');
    }
    if (req.status !== 'PENDING') {
      throw new BadRequestException('Only pending requests can be cancelled.');
    }
    req.status = 'CANCELLED';
    await this.em.flush();
    this.logger.log(`ACCESS_REQUEST_CANCELLED: id=${id}, by=${userId}`);
    void this.activityLog.logAction(
      await this.actorFor(userId),
      ActivityAction.ACCESS_CANCELLED,
      'access_request',
      req.id,
      req.requestedPages.length > 0
        ? { module: req.requestedModule, pages: req.requestedPages }
        : { module: req.requestedModule, level: req.requestedLevel },
    );
    return this.toDto(req);
  }

  // PHASE BBBG (Track 2): manual expiry of a stale pending request (PENDING → EXPIRED).
  // Operator decision (2026-06-16): no scheduled TTL job — expiry is an explicit admin action.
  async expire(id: string, admin: JwtPayload) {
    const req = await this.em.findOne(AccessRequest, { id });
    if (!req) {
      throw new NotFoundException('Access request not found');
    }
    if (req.status !== 'PENDING') {
      throw new BadRequestException('Only pending requests can be expired.');
    }
    req.status = 'EXPIRED';
    req.decidedBy = admin.sub;
    req.decidedAt = new Date();
    await this.em.flush();
    this.logger.log(`ACCESS_REQUEST_EXPIRED: id=${id}, by=${admin.sub}`);
    void this.activityLog.logAction(
      admin,
      ActivityAction.ACCESS_EXPIRED,
      'access_request',
      req.id,
      { target_user: req.userId, module: req.requestedModule },
    );
    return this.toDto(req);
  }

  // --- Page requests ---

  /**
   * 400 unless the module is an active, self-requestable system module and every page is
   * one of its active pages.
   */
  private async assertRequestablePages(
    moduleCode: string,
    pageCodes: string[],
  ): Promise<void> {
    if (!SELF_REQUESTABLE_MODULES.includes(moduleCode)) {
      throw new BadRequestException(
        `Pages of module "${moduleCode}" cannot be requested; ask an administrator.`,
      );
    }
    await this.loadActivePages(moduleCode, pageCodes);
  }

  /** The active module and its active pages with these codes; 400 if any is missing. */
  private async loadActivePages(
    moduleCode: string,
    pageCodes: string[],
  ): Promise<{ module: SystemModule; pages: PageModule[] }> {
    const module = await this.em.findOne(SystemModule, {
      code: moduleCode,
      is_active: true,
    });
    if (!module) {
      throw new BadRequestException(
        `Module "${moduleCode}" does not exist or is inactive.`,
      );
    }
    const pages = await this.em.find(PageModule, {
      code: { $in: pageCodes },
      module: module.id,
      is_active: true,
    });
    const found = new Set(pages.map((p) => p.code));
    const missing = pageCodes.filter((c) => !found.has(c));
    if (missing.length > 0) {
      throw new BadRequestException(
        `Not active pages of module "${moduleCode}": ${missing.join(', ')}`,
      );
    }
    return { module, pages };
  }

  /** granted_pages if given (a non-empty part of requested_pages), else every requested page. */
  private resolveGrantedPages(
    req: AccessRequest,
    grantedPages: string[] | undefined,
  ): string[] {
    if (grantedPages === undefined) return [...req.requestedPages];
    const requested = new Set(req.requestedPages);
    const granted = [
      ...new Set(grantedPages.map((c) => c.trim().toLowerCase())),
    ];
    const extra = granted.filter((c) => !requested.has(c));
    if (granted.length === 0 || extra.length > 0) {
      throw new BadRequestException(
        extra.length > 0
          ? `granted_pages must be requested pages; not requested: ${extra.join(', ')}`
          : 'granted_pages must name at least one requested page.',
      );
    }
    return granted;
  }

  /**
   * Assigns the user the request's module (reusing an existing assignment) and grants the
   * pages they do not have yet. Persisted with the request's own flush, so it all commits
   * together. Note that page grants narrow a module: a user who held the module with no
   * page grants is limited to the granted pages from now on.
   */
  private async grantPages(
    req: AccessRequest,
    pageCodes: string[],
    adminId: string,
  ): Promise<void> {
    const { module, pages } = await this.loadActivePages(
      req.requestedModule,
      pageCodes,
    );

    let assignment = await this.em.findOne(
      UserModuleAssignment,
      { userId: req.userId, system_module: module.id },
      { orderBy: { assignedAt: 'ASC' } },
    );
    const existing = new Set<string>();
    if (assignment) {
      const grants = await this.em.find(UserPageAssignment, {
        user_module_assignment: assignment.id,
        page_module: { $in: pages.map((p) => p.id) },
      });
      for (const g of grants) existing.add(g.page_module.id);
    } else {
      assignment = this.em.create(UserModuleAssignment, {
        userId: req.userId,
        system_module: module,
        module: legacyModuleForSystemCode(module.code),
        assignedBy: adminId,
      });
    }

    for (const page of pages) {
      if (existing.has(page.id)) continue;
      this.em.create(UserPageAssignment, {
        user_module_assignment: assignment,
        page_module: page,
        assigned_by: this.em.getReference(User, adminId),
      });
    }
  }

  /**
   * Removes the page grants listed in granted_pages from the user's assignments to the
   * request's module; other grants stay. An assignment left with no page grants is removed
   * as well: with none, page checks no longer restrict the user, so keeping it would widen
   * their access to the whole module instead of taking it away. Persisted with the
   * request's own flush.
   */
  private async revokePages(req: AccessRequest): Promise<void> {
    const pageCodes = req.grantedPages ?? [];
    if (pageCodes.length === 0) return;

    const module = await this.em.findOne(SystemModule, {
      code: req.requestedModule,
    });
    if (!module) return;
    const assignments = await this.em.find(UserModuleAssignment, {
      userId: req.userId,
      system_module: module.id,
    });
    if (assignments.length === 0) return;

    const assignmentIds = assignments.map((a) => a.id);
    const grants = await this.em.find(
      UserPageAssignment,
      { user_module_assignment: { $in: assignmentIds } },
      { populate: ['page_module'] },
    );
    const revoked = new Set(pageCodes);
    const kept = new Set<string>();
    for (const grant of grants) {
      if (revoked.has(grant.page_module.code)) {
        this.em.remove(grant);
      } else {
        kept.add(grant.user_module_assignment.id);
      }
    }
    for (const assignment of assignments) {
      const hadGrants = grants.some(
        (g) => g.user_module_assignment.id === assignment.id,
      );
      if (hadGrants && !kept.has(assignment.id)) {
        this.em.remove(assignment);
      }
    }
  }

  // PHASE BBCH (Track 3, R-374): build a real actor payload for self-service actions so audit
  // rows carry the requester's email/name (logAction uses user.email), not a blank string.
  private async actorFor(userId: string): Promise<JwtPayload> {
    const u = await this.em.findOne(User, { id: userId }, { filters: false });
    return {
      sub: userId,
      email: u?.email ?? '',
      roles: [],
      is_superadmin: false,
    };
  }

  private toDto(r: AccessRequest) {
    return {
      id: r.id,
      user_id: r.userId,
      requested_module: r.requestedModule,
      requested_pages: r.requestedPages ?? [],
      requested_level: r.requestedLevel ?? null,
      justification: r.justification ?? null,
      status: r.status,
      granted_pages: r.grantedPages ?? null,
      granted_level: r.grantedLevel ?? null,
      decision_note: r.decisionNote ?? null,
      decided_by: r.decidedBy ?? null,
      decided_at: r.decidedAt ?? null,
      requested_at: r.requestedAt,
    };
  }

  private async enrich(rows: AccessRequest[]) {
    const userIds = Array.from(new Set(rows.map((r) => r.userId)));
    const users = userIds.length
      ? await this.em.find(User, { id: { $in: userIds } }, { filters: false })
      : [];
    const byId = new Map(users.map((u) => [u.id, u]));
    return rows.map((r) => {
      const u = byId.get(r.userId);
      return {
        ...this.toDto(r),
        user: u
          ? {
              id: u.id,
              email: u.email,
              first_name: u.firstName,
              last_name: u.lastName,
            }
          : null,
      };
    });
  }
}
