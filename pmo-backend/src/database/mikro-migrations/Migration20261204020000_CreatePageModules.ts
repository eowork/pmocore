import { Migration } from '@mikro-orm/migrations';

/**
 * Access control — page_modules: the pages inside a system module. code is unique across all
 * modules. Deleting a module deletes its pages (module_id on delete cascade).
 *
 * Every statement is guarded so the migration can run against a database where the table
 * already exists.
 */
export class Migration20261204020000_CreatePageModules extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `create table if not exists "page_modules" ("id" uuid not null default gen_random_uuid(), "module_id" uuid not null, "name" varchar(100) not null, "code" varchar(100) not null, "route" varchar(100) not null, "description" text null, "sort_order" int not null default 0, "is_active" boolean not null default true, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), constraint "page_modules_pkey" primary key ("id"));`,
    );
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'page_modules_code_unique'
          and conrelid = '"page_modules"'::regclass
      ) then
        alter table "page_modules" add constraint "page_modules_code_unique" unique ("code");
      end if;
    end $$;`);
    this.addSql(
      `create index if not exists "page_modules_module_id_index" on "page_modules" ("module_id");`,
    );
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'page_modules_module_id_foreign'
          and conrelid = '"page_modules"'::regclass
      ) then
        alter table "page_modules" add constraint "page_modules_module_id_foreign" foreign key ("module_id") references "system_modules" ("id") on update cascade on delete cascade;
      end if;
    end $$;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "page_modules" cascade;`);
  }
}
