import { Migration } from '@mikro-orm/migrations';

/**
 * Access control — seeds system_modules and page_modules with the modules and pages the app
 * already has, taken from the sidebar (pmo-frontend/layouts/default.vue).
 *
 * Module codes are the lowercase of the existing names, so the ModuleType values in
 * user_module_assignments.module (CONSTRUCTION, REPAIR, OPERATIONS) map to a module by
 * lower(module) = code when module_id is backfilled.
 *
 * Pages the sidebar shows as "Soon" (disabled) are seeded with is_active = false. Their route
 * is the one reserved for them; no page exists there yet.
 *
 * Safe on production: rows are matched by their unique code and inserted only when missing
 * (ON CONFLICT (code) DO NOTHING), so a module or page already there, including one edited
 * through the API, is left as it is. Running it again changes nothing.
 */

interface SeedModule {
  code: string;
  name: string;
  description: string;
  sort_order: number;
}

interface SeedPage {
  module: string;
  code: string;
  name: string;
  route: string;
  sort_order: number;
  is_active: boolean;
}

const MODULES: SeedModule[] = [
  {
    code: 'operations',
    name: 'University Operations',
    description: 'BAR, UPR, BED and FAR reporting of university operations.',
    sort_order: 10,
  },
  {
    code: 'construction',
    name: 'Infrastructure Projects',
    description: 'Construction of infrastructure projects (COI).',
    sort_order: 20,
  },
  {
    code: 'reviews',
    name: 'Reviews',
    description: 'Review queue of records waiting for approval.',
    sort_order: 30,
  },
  {
    code: 'activity',
    name: 'Activity Logs',
    description: 'Audit trail of changes made in the system.',
    sort_order: 40,
  },
  {
    code: 'website',
    name: 'Public Website',
    description: 'Content of the public website.',
    sort_order: 50,
  },
  {
    code: 'user_management',
    name: 'User Management',
    description: 'Users, access requests, password resets and identity review.',
    sort_order: 60,
  },
  {
    code: 'repair',
    name: 'Repair Projects',
    description: 'Repair and maintenance projects.',
    sort_order: 70,
  },
  {
    code: 'gad',
    name: 'GAD',
    description: 'Gender and Development parity data.',
    sort_order: 80,
  },
  {
    code: 'reference_data',
    name: 'Reference Data',
    description: 'Shared lookup data such as contractors and funding sources.',
    sort_order: 90,
  },
];

const PAGES: SeedPage[] = [
  // CONSTRUCTION
  {
    module: 'construction',
    code: 'construction_infrastructure_projects',
    name: 'Infrastructure Projects',
    route: '/coi',
    sort_order: 10,
    is_active: true,
  },
  {
    module: 'construction',
    code: 'construction_project_proposals',
    name: 'Project Proposals',
    route: '/coi/proposals',
    sort_order: 20,
    is_active: false,
  },
  {
    module: 'construction',
    code: 'construction_tranche_management',
    name: 'Tranche Management',
    route: '/coi/tranches',
    sort_order: 30,
    is_active: false,
  },

  // OPERATIONS (University Operations)
  {
    module: 'operations',
    code: 'operations_bar',
    name: 'BAR',
    route: '/university-operations',
    sort_order: 10,
    is_active: true,
  },
  {
    module: 'operations',
    code: 'operations_upr',
    name: 'UPR',
    route: '/university-operations/upr',
    sort_order: 20,
    is_active: true,
  },
  {
    module: 'operations',
    code: 'operations_bed',
    name: 'BED',
    route: '/university-operations/bed',
    sort_order: 30,
    is_active: false,
  },
  {
    module: 'operations',
    code: 'operations_far',
    name: 'FAR',
    route: '/university-operations/far',
    sort_order: 40,
    is_active: false,
  },

  // REPAIR
  {
    module: 'repair',
    code: 'repair_projects',
    name: 'Repair Projects',
    route: '/repairs',
    sort_order: 10,
    is_active: true,
  },

  // GAD
  {
    module: 'gad',
    code: 'gad_parity',
    name: 'GAD Parity',
    route: '/gad',
    sort_order: 10,
    is_active: true,
  },

  // REVIEWS
  {
    module: 'reviews',
    code: 'reviews_pending_reviews',
    name: 'Pending Reviews',
    route: '/admin/pending-reviews',
    sort_order: 10,
    is_active: true,
  },

  // ACTIVITY
  {
    module: 'activity',
    code: 'activity_logs',
    name: 'Activity Logs',
    route: '/coi/activity-logs',
    sort_order: 10,
    is_active: true,
  },

  // WEBSITE: only the Homepage exists; the rest are "Soon" in the sidebar.
  {
    module: 'website',
    code: 'website_homepage',
    name: 'Homepage',
    route: '/admin/homepage-management',
    sort_order: 10,
    is_active: true,
  },
  {
    module: 'website',
    code: 'website_announcements',
    name: 'Announcements',
    route: '/admin/website/announcements',
    sort_order: 20,
    is_active: false,
  },
  {
    module: 'website',
    code: 'website_carousel',
    name: 'Carousel',
    route: '/admin/website/carousel',
    sort_order: 30,
    is_active: false,
  },
  {
    module: 'website',
    code: 'website_quick_links',
    name: 'Quick Links',
    route: '/admin/website/quick-links',
    sort_order: 40,
    is_active: false,
  },
  {
    module: 'website',
    code: 'website_contact_information',
    name: 'Contact Information',
    route: '/admin/website/contact-information',
    sort_order: 50,
    is_active: false,
  },
  {
    module: 'website',
    code: 'website_footer',
    name: 'Footer',
    route: '/admin/website/footer',
    sort_order: 60,
    is_active: false,
  },
  {
    module: 'website',
    code: 'website_themes',
    name: 'Themes',
    route: '/admin/website/themes',
    sort_order: 70,
    is_active: false,
  },
  {
    module: 'website',
    code: 'website_future_public_pages',
    name: 'Future Public Pages',
    route: '/admin/website/future-public-pages',
    sort_order: 80,
    is_active: false,
  },

  // USER MANAGEMENT
  {
    module: 'user_management',
    code: 'user_management_users',
    name: 'Users',
    route: '/users',
    sort_order: 10,
    is_active: true,
  },
  {
    module: 'user_management',
    code: 'user_management_access_requests',
    name: 'Access Requests',
    route: '/admin/access-requests',
    sort_order: 20,
    is_active: true,
  },
  {
    module: 'user_management',
    code: 'user_management_password_resets',
    name: 'Password Resets',
    route: '/admin/password-resets',
    sort_order: 30,
    is_active: true,
  },
  {
    module: 'user_management',
    code: 'user_management_identity_review',
    name: 'Identity Review',
    route: '/admin/identity-review',
    sort_order: 40,
    is_active: true,
  },

  // REFERENCE DATA
  {
    module: 'reference_data',
    code: 'reference_data_contractors',
    name: 'Contractors',
    route: '/contractors',
    sort_order: 10,
    is_active: true,
  },
  {
    module: 'reference_data',
    code: 'reference_data_funding_sources',
    name: 'Funding Sources',
    route: '/funding-sources',
    sort_order: 20,
    is_active: true,
  },
];

// SQL string literal. The seed data is fixed, but quotes are still escaped.
function lit(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

function list(values: string[]): string {
  return values.map(lit).join(', ');
}

export class Migration20261204060000_SeedSystemAndPageModules extends Migration {
  override async up(): Promise<void> {
    const moduleRows = MODULES.map(
      (m) =>
        `(${lit(m.code)}, ${lit(m.name)}, ${lit(m.description)}, ${m.sort_order}, true)`,
    ).join(',\n        ');

    this.addSql(`
      insert into "system_modules" ("code", "name", "description", "sort_order", "is_active")
      values
        ${moduleRows}
      on conflict ("code") do nothing;
    `);

    // Each page is joined to its module by code, so it gets the module's real id whether
    // the module was inserted above or already existed.
    const pageRows = PAGES.map(
      (p) =>
        `(${lit(p.module)}, ${lit(p.code)}, ${lit(p.name)}, ${lit(p.route)}, ${p.sort_order}, ${p.is_active})`,
    ).join(',\n        ');

    this.addSql(`
      insert into "page_modules" ("module_id", "code", "name", "route", "sort_order", "is_active")
      select m."id", v."code", v."name", v."route", v."sort_order", v."is_active"
      from (
        values
        ${pageRows}
      ) as v ("module_code", "code", "name", "route", "sort_order", "is_active")
      join "system_modules" m on m."code" = v."module_code"
      on conflict ("code") do nothing;
    `);
  }

  override async down(): Promise<void> {
    // Removes only the seeded rows. Deleting a module cascades to its pages and its user
    // assignments, so this also drops any access granted on them since.
    this.addSql(
      `delete from "page_modules" where "code" in (${list(PAGES.map((p) => p.code))});`,
    );
    this.addSql(
      `delete from "system_modules" where "code" in (${list(MODULES.map((m) => m.code))});`,
    );
  }
}
