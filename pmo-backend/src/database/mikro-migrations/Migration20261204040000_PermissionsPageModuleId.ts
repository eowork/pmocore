import { Migration } from '@mikro-orm/migrations';

/**
 * Access control — permissions.page_module_id: optional link from a permission to the page it
 * belongs to. On delete set null, not cascade: permissions are soft-deleted (deleted_at), so
 * a database cascade would remove them, and their role_permissions, behind the app's back.
 *
 * Every statement is guarded so the migration can run more than once.
 */
export class Migration20261204040000_PermissionsPageModuleId extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table "permissions" add column if not exists "page_module_id" uuid null;`,
    );
    this.addSql(
      `create index if not exists "permissions_page_module_id_index" on "permissions" ("page_module_id");`,
    );
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'permissions_page_module_id_foreign'
          and conrelid = '"permissions"'::regclass
      ) then
        alter table "permissions" add constraint "permissions_page_module_id_foreign" foreign key ("page_module_id") references "page_modules" ("id") on update cascade on delete set null;
      end if;
    end $$;`);
  }

  override async down(): Promise<void> {
    this.addSql(
      `alter table "permissions" drop constraint if exists "permissions_page_module_id_foreign";`,
    );
    this.addSql(`drop index if exists "permissions_page_module_id_index";`);
    this.addSql(
      `alter table "permissions" drop column if exists "page_module_id";`,
    );
  }
}
