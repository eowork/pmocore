import { Migration } from '@mikro-orm/migrations';

/**
 * Access control — user_module_assignments moves from the legacy module column (ModuleType)
 * to module_id (system_modules).
 *
 * 1. module becomes nullable: assignments to system modules with no ModuleType (reviews,
 *    website, gad, ...) have nothing to put there. The existing check constraint still
 *    limits non-null values to CONSTRUCTION, REPAIR, OPERATIONS and ALL.
 * 2. Existing rows get their module_id from the seeded system module whose code is the
 *    lowercase of their module (CONSTRUCTION -> construction, ...). ALL is a wildcard with
 *    no single module, so those rows keep module_id null. Rows that already have a
 *    module_id are left alone, so running this again changes nothing.
 *
 * Runs after Migration20261204060000_SeedSystemAndPageModules, which creates the modules.
 */
export class Migration20261204070000_UserModuleAssignmentsSystemModule extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table "user_module_assignments" alter column "module" drop not null;`,
    );
    this.addSql(`
      update "user_module_assignments" uma
      set "module_id" = sm."id"
      from "system_modules" sm
      where uma."module_id" is null
        and uma."module" is not null
        and sm."code" = lower(uma."module"::text);
    `);
  }

  override async down(): Promise<void> {
    // module_id values are kept: the column belongs to an earlier migration. Restoring NOT
    // NULL is impossible while rows without a legacy module exist, and deleting them would
    // revoke access, so the down migration stops and says so instead.
    this.addSql(`do $$ begin
      if exists (select 1 from "user_module_assignments" where "module" is null) then
        raise exception 'user_module_assignments has rows with no legacy module; reassign or delete them before restoring NOT NULL';
      end if;
      alter table "user_module_assignments" alter column "module" set not null;
    end $$;`);
  }
}
