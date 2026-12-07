/**
 * page_modules.code values the backend gates on, as seeded by
 * Migration20261204060000_SeedSystemAndPageModules (Access Control: Migration20261206010000_SeedAccessControlPage). Use these with @RequirePage instead of
 * string literals so a typo is a compile error.
 */
export const PAGE = {
  INFRASTRUCTURE_PROJECTS: 'construction_infrastructure_projects',
  BAR: 'operations_bar',
  UPR: 'operations_upr',
  REPAIR_PROJECTS: 'repair_projects',
  GAD_PARITY: 'gad_parity',
  PENDING_REVIEWS: 'reviews_pending_reviews',
  ACTIVITY_LOGS: 'activity_logs',
  HOMEPAGE: 'website_homepage',
  USERS: 'user_management_users',
  ACCESS_REQUESTS: 'user_management_access_requests',
  PASSWORD_RESETS: 'user_management_password_resets',
  IDENTITY_REVIEW: 'user_management_identity_review',
  ACCESS_CONTROL: 'user_management_access_control',
  CONTRACTORS: 'reference_data_contractors',
  FUNDING_SOURCES: 'reference_data_funding_sources',
} as const;

export type PageCode = (typeof PAGE)[keyof typeof PAGE];
