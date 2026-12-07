import { Migration } from '@mikro-orm/migrations';

/**
 * UPR reports: prepared_by and approved_by become user references (uuid -> users.id)
 * instead of typed names.
 *
 * - prepared_by: not null. Existing reports get their creator (created_by) as preparer.
 * - approved_by: nullable. The typed approver names cannot be matched to accounts, so
 *   existing values are cleared.
 *
 * Both get an index and a foreign key (on delete restrict, on update cascade), like
 * created_by. Every step is guarded, so the migration is safe to re-run.
 */
export class Migration20261203030000_UprReportPreparedApprovedByUser extends Migration {
  override async up(): Promise<void> {
    // Swap the varchar columns for uuid ones, only while they are still varchar.
    this.addSql(`do $$ begin
      if exists (
        select 1 from information_schema.columns
        where table_schema = current_schema() and table_name = 'upr_reports'
          and column_name = 'prepared_by' and data_type <> 'uuid'
      ) then
        alter table "upr_reports" alter column "prepared_by" type uuid using null;
      end if;
      if exists (
        select 1 from information_schema.columns
        where table_schema = current_schema() and table_name = 'upr_reports'
          and column_name = 'approved_by' and data_type <> 'uuid'
      ) then
        alter table "upr_reports" alter column "approved_by" type uuid using null;
      end if;
    end $$;`);
    this.addSql(
      `alter table "upr_reports" add column if not exists "prepared_by" uuid null, add column if not exists "approved_by" uuid null;`,
    );

    // Every report needs a preparer: default to whoever created it.
    this.addSql(
      `update "upr_reports" set "prepared_by" = "created_by" where "prepared_by" is null;`,
    );
    this.addSql(
      `alter table "upr_reports" alter column "prepared_by" set not null;`,
    );

    this.addSql(
      `create index if not exists "upr_reports_prepared_by_index" on "upr_reports" ("prepared_by");`,
    );
    this.addSql(
      `create index if not exists "upr_reports_approved_by_index" on "upr_reports" ("approved_by");`,
    );
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'upr_reports_prepared_by_foreign'
          and conrelid = '"upr_reports"'::regclass
      ) then
        alter table "upr_reports" add constraint "upr_reports_prepared_by_foreign" foreign key ("prepared_by") references "users" ("id") on update cascade on delete restrict;
      end if;
      if not exists (
        select 1 from pg_constraint
        where conname = 'upr_reports_approved_by_foreign'
          and conrelid = '"upr_reports"'::regclass
      ) then
        alter table "upr_reports" add constraint "upr_reports_approved_by_foreign" foreign key ("approved_by") references "users" ("id") on update cascade on delete restrict;
      end if;
    end $$;`);
  }

  override async down(): Promise<void> {
    // Back to typed names. prepared_by is refilled from the preparer's account name; the
    // approver's name is refilled the same way.
    this.addSql(
      `alter table "upr_reports" drop constraint if exists "upr_reports_prepared_by_foreign", drop constraint if exists "upr_reports_approved_by_foreign";`,
    );
    this.addSql(`drop index if exists "upr_reports_prepared_by_index";`);
    this.addSql(`drop index if exists "upr_reports_approved_by_index";`);
    this.addSql(
      `alter table "upr_reports" add column if not exists "prepared_by_name" varchar(255) null, add column if not exists "approved_by_name" varchar(255) null;`,
    );
    this.addSql(`update "upr_reports" r
      set "prepared_by_name" = nullif(trim(concat_ws(' ', u."first_name", u."last_name")), '')
      from "users" u where u."id" = r."prepared_by";`);
    this.addSql(`update "upr_reports" r
      set "approved_by_name" = nullif(trim(concat_ws(' ', u."first_name", u."last_name")), '')
      from "users" u where u."id" = r."approved_by";`);
    this.addSql(
      `alter table "upr_reports" drop column if exists "prepared_by", drop column if exists "approved_by";`,
    );
    this.addSql(
      `alter table "upr_reports" rename column "prepared_by_name" to "prepared_by";`,
    );
    this.addSql(
      `alter table "upr_reports" rename column "approved_by_name" to "approved_by";`,
    );
  }
}
