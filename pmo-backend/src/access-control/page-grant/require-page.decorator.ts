import { SetMetadata } from '@nestjs/common';
import type { PageCode } from './page-codes';

export const REQUIRE_PAGE_KEY = 'requirePage';

/**
 * Marks a controller or handler as serving these pages; PageGrantGuard lets the request
 * through when any of them is allowed for the user. On a handler it replaces the
 * controller's pages.
 */
export const RequirePage = (...pages: PageCode[]) =>
  SetMetadata(REQUIRE_PAGE_KEY, pages);

/**
 * Exempts a handler from its controller's @RequirePage: for endpoints other pages share,
 * such as lookups used by forms, the dashboard and the drafts list.
 */
export const SkipPageGrant = () => SetMetadata(REQUIRE_PAGE_KEY, []);
