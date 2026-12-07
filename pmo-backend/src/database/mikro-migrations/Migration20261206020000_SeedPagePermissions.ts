import { Migration } from '@mikro-orm/migrations';

/**
 * Access control — seeds the page permissions catalog. Each permission is linked to its page
 * by looking the page up in page_modules by code, and its legacy "module" column is set to
 * that page's system module code.
 *
 * Names are "<resource>.<action>", e.g. "upr.submit". They are flagged is_system, so they
 * cannot be renamed or deleted through the API: code checks them by name.
 *
 * Safe on production:
 * - A permission whose page does not exist is skipped (inner join on page_modules).
 * - A permission whose name already exists is not overwritten. If it has no page yet, it is
 *   linked to this one; a page set through the API is kept.
 * - Running it again changes nothing.
 *
 * No role is given these permissions here; assign them with /role or /role-permission.
 */

interface SeedPermission {
  page: string;
  resource: string;
  action: string;
  display_name: string;
  description: string;
}

// Pages, as seeded by Migration20261204060000_SeedSystemAndPageModules.
const BAR = 'operations_bar';
const UPR = 'operations_upr';
const INFRASTRUCTURE_PROJECTS = 'construction_infrastructure_projects';
const PENDING_REVIEWS = 'reviews_pending_reviews';
const HOMEPAGE = 'website_homepage';

function actions(
  page: string,
  resource: string,
  label: string,
  verbs: [action: string, display: string, description: string][],
): SeedPermission[] {
  return verbs.map(([action, display, description]) => ({
    page,
    resource,
    action,
    display_name: `${display} ${label}`,
    description,
  }));
}

const PERMISSIONS: SeedPermission[] = [
  // Fiscal years are configured on the BAR page of University Operations.
  ...actions(BAR, 'fiscal_year', 'Fiscal Year', [
    ['create', 'Create', 'Add a fiscal year.'],
    ['edit', 'Edit', 'Change a fiscal year.'],
    ['delete', 'Delete', 'Remove a fiscal year.'],
  ]),

  // BAR No. 1 physical accomplishment.
  ...actions(BAR, 'physical_accomplishment', 'Physical Accomplishment', [
    ['create', 'Create', 'Encode physical accomplishment data.'],
    ['edit', 'Edit', 'Change physical accomplishment data.'],
    ['submit', 'Submit', 'Submit physical accomplishment data for review.'],
    ['approve', 'Approve', 'Approve submitted physical accomplishment data.'],
    ['reject', 'Reject', 'Reject submitted physical accomplishment data.'],
    [
      'export',
      'Export',
      'Export physical accomplishment data to PDF or Excel.',
    ],
  ]),

  // Unified Performance Report.
  ...actions(UPR, 'upr', 'UPR', [
    ['create', 'Create', 'Create a Unified Performance Report.'],
    ['edit', 'Edit', 'Change a Unified Performance Report.'],
    ['submit', 'Submit', 'Submit a Unified Performance Report for review.'],
    ['export', 'Export', 'Export a Unified Performance Report.'],
    ['delete', 'Delete', 'Delete a Unified Performance Report.'],
  ]),

  ...actions(
    INFRASTRUCTURE_PROJECTS,
    'infrastructure_project',
    'Infrastructure Project',
    [
      ['create', 'Create', 'Create an infrastructure project.'],
      ['edit', 'Edit', 'Change an infrastructure project.'],
      ['submit', 'Submit', 'Submit an infrastructure project for review.'],
      ['delete', 'Delete', 'Delete an infrastructure project.'],
    ],
  ),

  ...actions(PENDING_REVIEWS, 'pending_review', 'Pending Review', [
    ['approve', 'Approve', 'Approve a record waiting in the review queue.'],
    ['reject', 'Reject', 'Reject a record waiting in the review queue.'],
  ]),

  // The homepage is the only active page of the Public Website module.
  ...actions(HOMEPAGE, 'website', 'Website Content', [
    ['create', 'Create', 'Add content to the public website.'],
    ['edit', 'Edit', 'Change content of the public website.'],
    ['delete', 'Delete', 'Remove content from the public website.'],
  ]),
];

function permissionName(p: SeedPermission): string {
  return `${p.resource}.${p.action}`;
}

// SQL string literal. The seed data is fixed, but quotes are still escaped.
function lit(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

export class Migration20261206020000_SeedPagePermissions extends Migration {
  override async up(): Promise<void> {
    const rows = PERMISSIONS.map(
      (p) =>
        `(${lit(p.page)}, ${lit(permissionName(p))}, ${lit(p.display_name)}, ${lit(p.description)}, ${lit(p.resource)}, ${lit(p.action)})`,
    ).join(',\n        ');

    this.addSql(`
      insert into "permissions"
        ("name", "display_name", "description", "module", "resource", "action", "is_system", "page_module_id", "created_at", "updated_at")
      select v."name", v."display_name", v."description", m."code", v."resource", v."action", true, pm."id", now(), now()
      from (
        values
        ${rows}
      ) as v ("page_code", "name", "display_name", "description", "resource", "action")
      join "page_modules" pm on pm."code" = v."page_code"
      join "system_modules" m on m."id" = pm."module_id"
      on conflict ("name") do update
        set "page_module_id" = excluded."page_module_id",
            "updated_at" = now()
        where "permissions"."page_module_id" is null;
    `);
  }

  override async down(): Promise<void> {
    const names = PERMISSIONS.map((p) => lit(permissionName(p))).join(', ');
    // role_permissions.permission_id has no ON DELETE action, so the links go first.
    this.addSql(`
      delete from "role_permissions"
      where "permission_id" in (select "id" from "permissions" where "name" in (${names}));
    `);
    this.addSql(`delete from "permissions" where "name" in (${names});`);
  }
}
