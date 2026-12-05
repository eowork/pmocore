import { Migration } from '@mikro-orm/migrations';

/**
 * Access control — user_module_assignments.module_id: optional link from a module assignment
 * to its system_modules row. Nullable: existing assignments keep using the module enum
 * column and are not backfilled. Deleting a system module deletes its assignments.
 *
 * Every statement is guarded so the migration can run more than once.
 */
export class Migration20261204030000_UserModuleAssignmentsModuleId extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table "user_module_assignments" add column if not exists "module_id" uuid null;`,
    );
    this.addSql(
      `create index if not exists "user_module_assignments_module_id_index" on "user_module_assignments" ("module_id");`,
    );
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'user_module_assignments_module_id_foreign'
          and conrelid = '"user_module_assignments"'::regclass
      ) then
        alter table "user_module_assignments" add constraint "user_module_assignments_module_id_foreign" foreign key ("module_id") references "system_modules" ("id") on update cascade on delete cascade;
      end if;
    end $$;`);
  }

  override async down(): Promise<void> {
    this.addSql(
      `alter table "user_module_assignments" drop constraint if exists "user_module_assignments_module_id_foreign";`,
    );
    this.addSql(
      `drop index if exists "user_module_assignments_module_id_index";`,
    );
    this.addSql(
      `alter table "user_module_assignments" drop column if exists "module_id";`,
    );
  }
}
