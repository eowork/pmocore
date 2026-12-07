import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { EntityManager } from '@mikro-orm/postgresql';
import { PageModule } from '../../database/entities/page-module.entity';
import { UserPageAssignment } from '../../database/entities/user-page-assignments.entity';
import type { JwtPayload } from '../../common/interfaces';
import { REQUIRE_PAGE_KEY } from './require-page.decorator';

/**
 * Enforces user page assignments on endpoints marked with @RequirePage. Same rule as the
 * frontend permission middleware (canViewPage):
 *
 *   - Page grants only narrow access. A user with page grants in a page's module may use
 *     only the granted pages of that module; a user with none there is not restricted at
 *     page level, so users without page grants keep the access they had before.
 *   - Admin and SuperAdmin are never restricted.
 *   - Pages that do not exist or are inactive (or whose module is inactive) do not restrict.
 *   - With several pages on an endpoint, any one allowed page is enough.
 *
 * Registered as a global guard after the global JwtAuthGuard, so request.user is set; public
 * routes (no user) pass through. Role checks (RolesGuard) still apply on top of this.
 */
@Injectable()
export class PageGrantGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly em: EntityManager,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const codes = this.reflector.getAllAndOverride<string[] | undefined>(
      REQUIRE_PAGE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!codes || codes.length === 0) return true;

    const user = context
      .switchToHttp()
      .getRequest<{ user?: JwtPayload }>().user;
    if (!user?.sub) return true;
    if (
      user.is_superadmin ||
      user.roles?.some((r) => r === 'Admin' || r === 'SuperAdmin')
    ) {
      return true;
    }

    // Forked so the guard's reads do not land in the request's identity map.
    const em = this.em.fork();
    const pages = await em.find(
      PageModule,
      { code: { $in: codes }, is_active: true, module: { is_active: true } },
      { populate: ['module'] },
    );
    if (pages.length === 0) return true;

    const grants = await em.find(
      UserPageAssignment,
      {
        user_module_assignment: { userId: user.sub },
        page_module: { module: { $in: pages.map((p) => p.module.id) } },
      },
      { populate: ['page_module'] },
    );

    // Granted page ids, per module the user has page grants in.
    const grantedByModule = new Map<string, Set<string>>();
    for (const grant of grants) {
      const moduleId = grant.page_module.module.id;
      if (!grantedByModule.has(moduleId)) {
        grantedByModule.set(moduleId, new Set());
      }
      grantedByModule.get(moduleId)!.add(grant.page_module.id);
    }

    const allowed = pages.some((page) => {
      const granted = grantedByModule.get(page.module.id);
      return !granted || granted.has(page.id);
    });
    if (allowed) return true;

    throw new ForbiddenException(
      `You have not been granted access to this page (${pages.map((p) => p.name).join(', ')})`,
    );
  }
}
