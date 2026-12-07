import { Migration } from '@mikro-orm/migrations';

/**
 * Access control — system_modules: the top-level modules of the system (e.g. University
 * Operations). code is the stable key the code refers to a module by, so it is unique.
 *
 * Every statement is guarded so the migration can run against a database where the table
 * already exists.
 */
export class Migration20261204010000_CreateSystemModules extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `create table if not exists "system_modules" ("id" uuid not null default gen_random_uuid(), "name" varchar(100) not null, "code" varchar(100) not null, "description" text null, "sort_order" int not null default 0, "is_active" boolean not null default true, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), constraint "system_modules_pkey" primary key ("id"));`,
    );
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'system_modules_code_unique'
          and conrelid = '"system_modules"'::regclass
      ) then
        alter table "system_modules" add constraint "system_modules_code_unique" unique ("code");
      end if;
    end $$;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "system_modules" cascade;`);
  }
}
