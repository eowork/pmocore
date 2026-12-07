import { Migration } from '@mikro-orm/migrations';

/**
 * Access control — gives the Admin and Staff roles the page permissions seeded by
 * Migration20261206020000_SeedPagePermissions.
 *
 * Admin gets every one. Staff gets what Staff can already do through @Roles today, so
 * nobody gains or loses access when checks start reading role_permissions:
 * - Infrastructure projects and UPR: create, edit, submit, delete (and UPR export), routes
 *   open to @Roles('Admin', 'Staff').
 * - Physical accomplishment: create, edit, submit, export. Approve and reject stay with
 *   approvers (Admin, or a module Approver/Manager), not the Staff role.
 * - Not fiscal years (Admin/SuperAdmin only), not the review queue, not the website.
 *
 * Safe on production: roles and permissions are matched by name, so a missing role or
 * permission is skipped, and existing links are left alone (ON CONFLICT DO NOTHING).
 * Running it again changes nothing.
 */

const ALL_PERMISSIONS = [
  'fiscal_year.create',
  'fiscal_year.edit',
  'fiscal_year.delete',
  'physical_accomplishment.create',
  'physical_accomplishment.edit',
  'physical_accomplishment.submit',
  'physical_accomplishment.approve',
  'physical_accomplishment.reject',
  'physical_accomplishment.export',
  'upr.create',
  'upr.edit',
  'upr.submit',
  'upr.export',
  'upr.delete',
  'infrastructure_project.create',
  'infrastructure_project.edit',
  'infrastructure_project.submit',
  'infrastructure_project.delete',
  'pending_review.approve',
  'pending_review.reject',
  'website.create',
  'website.edit',
  'website.delete',
];

const STAFF_PERMISSIONS = [
  'physical_accomplishment.create',
  'physical_accomplishment.edit',
  'physical_accomplishment.submit',
  'physical_accomplishment.export',
  'upr.create',
  'upr.edit',
  'upr.submit',
  'upr.export',
  'upr.delete',
  'infrastructure_project.create',
  'infrastructure_project.edit',
  'infrastructure_project.submit',
  'infrastructure_project.delete',
];

const GRANTS: Record<string, string[]> = {
  Admin: ALL_PERMISSIONS,
  Staff: STAFF_PERMISSIONS,
};

// SQL string literal. The seed data is fixed, but quotes are still escaped.
function lit(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

function pairs(): string {
  return Object.entries(GRANTS)
    .flatMap(([role, names]) =>
      names.map((name) => `(${lit(role)}, ${lit(name)})`),
    )
    .join(',\n        ');
}

export class Migration20261206030000_SeedAdminStaffPagePermissions extends Migration {
  override async up(): Promise<void> {
    // Soft-deleted roles and permissions are skipped: a link to them would not count.
    this.addSql(`
      insert into "role_permissions" ("role_id", "permission_id", "created_at")
      select r."id", p."id", now()
      from (
        values
        ${pairs()}
      ) as v ("role_name", "permission_name")
      join "roles" r on r."name" = v."role_name" and r."deleted_at" is null
      join "permissions" p on p."name" = v."permission_name" and p."deleted_at" is null
      on conflict ("role_id", "permission_id") do nothing;
    `);
  }

  override async down(): Promise<void> {
    // Removes exactly the pairs above, whether this migration or someone else made them.
    this.addSql(`
      delete from "role_permissions" rp
      using (
        values
        ${pairs()}
      ) as v ("role_name", "permission_name"),
      "roles" r, "permissions" p
      where r."name" = v."role_name"
        and p."name" = v."permission_name"
        and rp."role_id" = r."id"
        and rp."permission_id" = p."id";
    `);
  }
}
