import { Migration } from '@mikro-orm/migrations';

/**
 * UPR reports: separate the owning account from the names printed on the form.
 *
 * 1. The user foreign key prepared_by (uuid -> users.id) is renamed to created_by, together
 *    with its index and foreign key constraint. Data is kept as is.
 * 2. prepared_by is added back as a plain varchar(255): the preparer's name as printed,
 *    typed by the user (titles and extensions included). Existing reports are backfilled
 *    with their creator's first and last name, which is what the PDF printed until now.
 * 3. approved_by varchar(255) is added: the approver's name as printed. Not a user reference
 *    on purpose. Existing reports have none.
 *
 * Every step is guarded, so the migration is safe to re-run on a partly migrated database.
 */
export class Migration20261203020000_UprReportCreatedByPreparedApprovedBy extends Migration {
  override async up(): Promise<void> {
    // 1. Rename the uuid column, only while it is still the old uuid prepared_by.
    this.addSql(`do $$ begin
      if exists (
        select 1 from information_schema.columns
        where table_schema = current_schema() and table_name = 'upr_reports'
          and column_name = 'prepared_by' and data_type = 'uuid'
      ) and not exists (
        select 1 from information_schema.columns
        where table_schema = current_schema() and table_name = 'upr_reports'
          and column_name = 'created_by'
      ) then
        alter table "upr_reports" rename column "prepared_by" to "created_by";
      end if;
    end $$;`);
    this.addSql(
      `alter index if exists "upr_reports_prepared_by_index" rename to "upr_reports_created_by_index";`,
    );
    this.addSql(`do $$ begin
      if exists (
        select 1 from pg_constraint
        where conname = 'upr_reports_prepared_by_foreign'
          and conrelid = '"upr_reports"'::regclass
      ) then
        alter table "upr_reports" rename constraint "upr_reports_prepared_by_foreign" to "upr_reports_created_by_foreign";
      end if;
    end $$;`);

    // 2 + 3. The printed names.
    this.addSql(
      `alter table "upr_reports" add column if not exists "prepared_by" varchar(255) null, add column if not exists "approved_by" varchar(255) null;`,
    );

    // Backfill the printed preparer from the creator's account name.
    this.addSql(`update "upr_reports" r
      set "prepared_by" = nullif(trim(concat_ws(' ', u."first_name", u."last_name")), '')
      from "users" u
      where u."id" = r."created_by" and r."prepared_by" is null;`);
  }

  override async down(): Promise<void> {
    // The typed names are dropped; created_by goes back to being prepared_by.
    this.addSql(
      `alter table "upr_reports" drop column if exists "approved_by", drop column if exists "prepared_by";`,
    );
    this.addSql(`do $$ begin
      if exists (
        select 1 from information_schema.columns
        where table_schema = current_schema() and table_name = 'upr_reports'
          and column_name = 'created_by'
      ) then
        alter table "upr_reports" rename column "created_by" to "prepared_by";
      end if;
    end $$;`);
    this.addSql(
      `alter index if exists "upr_reports_created_by_index" rename to "upr_reports_prepared_by_index";`,
    );
    this.addSql(`do $$ begin
      if exists (
        select 1 from pg_constraint
        where conname = 'upr_reports_created_by_foreign'
          and conrelid = '"upr_reports"'::regclass
      ) then
        alter table "upr_reports" rename constraint "upr_reports_created_by_foreign" to "upr_reports_prepared_by_foreign";
      end if;
    end $$;`);
  }
}
