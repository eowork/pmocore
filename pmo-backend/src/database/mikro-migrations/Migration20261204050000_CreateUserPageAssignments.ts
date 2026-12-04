import { Migration } from '@mikro-orm/migrations';

/**
 * Access control — user_page_assignments: grants one page to a user, under their assignment
 * to the page's module. A page can be granted once per assignment (unique pair).
 *
 * Deleting the module assignment or the page deletes the grant. assigned_by is set to null
 * when that user is deleted, so the grant survives its granter.
 *
 * Every statement is guarded so the migration can run against a database where the table
 * already exists.
 */
export class Migration20261204050000_CreateUserPageAssignments extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `create table if not exists "user_page_assignments" ("id" uuid not null default gen_random_uuid(), "user_module_assignment_id" uuid not null, "page_module_id" uuid not null, "assigned_by" uuid null, "created_at" timestamptz not null default now(), constraint "user_page_assignments_pkey" primary key ("id"));`,
    );
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'user_page_assignments_assignment_page_unique'
          and conrelid = '"user_page_assignments"'::regclass
      ) then
        alter table "user_page_assignments" add constraint "user_page_assignments_assignment_page_unique" unique ("user_module_assignment_id", "page_module_id");
      end if;
    end $$;`);
    this.addSql(
      `create index if not exists "user_page_assignments_page_module_id_index" on "user_page_assignments" ("page_module_id");`,
    );
    this.addSql(
      `create index if not exists "user_page_assignments_assigned_by_index" on "user_page_assignments" ("assigned_by");`,
    );
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'user_page_assignments_user_module_assignment_id_foreign'
          and conrelid = '"user_page_assignments"'::regclass
      ) then
        alter table "user_page_assignments" add constraint "user_page_assignments_user_module_assignment_id_foreign" foreign key ("user_module_assignment_id") references "user_module_assignments" ("id") on update cascade on delete cascade;
      end if;
    end $$;`);
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'user_page_assignments_page_module_id_foreign'
          and conrelid = '"user_page_assignments"'::regclass
      ) then
        alter table "user_page_assignments" add constraint "user_page_assignments_page_module_id_foreign" foreign key ("page_module_id") references "page_modules" ("id") on update cascade on delete cascade;
      end if;
    end $$;`);
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'user_page_assignments_assigned_by_foreign'
          and conrelid = '"user_page_assignments"'::regclass
      ) then
        alter table "user_page_assignments" add constraint "user_page_assignments_assigned_by_foreign" foreign key ("assigned_by") references "users" ("id") on update cascade on delete set null;
      end if;
    end $$;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "user_page_assignments" cascade;`);
  }
}
