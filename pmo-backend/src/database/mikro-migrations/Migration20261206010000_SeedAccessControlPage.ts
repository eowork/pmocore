import { Migration } from '@mikro-orm/migrations';

/**
 * Access control — seeds the Access Control page (/admin/access-control) under the User
 * Management module, active.
 *
 * Safe on production: the page is matched by its unique code and inserted only when missing
 * (ON CONFLICT (code) DO NOTHING), so a row already there, including one edited through the
 * API, is left as it is. It is joined to its module by code, so it gets the module's real id;
 * if the user_management module does not exist (removed after
 * Migration20261204060000_SeedSystemAndPageModules), nothing is inserted. Running it again
 * changes nothing.
 */
export class Migration20261206010000_SeedAccessControlPage extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
      insert into "page_modules" ("module_id", "code", "name", "route", "sort_order", "is_active")
      select m."id", 'user_management_access_control', 'Access Control', '/admin/access-control', 50, true
      from "system_modules" m
      where m."code" = 'user_management'
      on conflict ("code") do nothing;
    `);
  }

  override async down(): Promise<void> {
    // Deleting the page also deletes user grants on it (on delete cascade) and unlinks its
    // permissions (on delete set null).
    this.addSql(
      `delete from "page_modules" where "code" = 'user_management_access_control';`,
    );
  }
}
