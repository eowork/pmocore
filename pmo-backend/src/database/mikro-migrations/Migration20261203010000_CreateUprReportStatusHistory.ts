import { Migration } from '@mikro-orm/migrations';

/**
 * UPR — status history (audit trail of report workflow changes).
 *
 * One row per status change: report, from_status (null for the creation entry), to_status,
 * who made the change (changed_by -> users.id), optional remarks (required by the API when
 * a report is returned) and when.
 *
 * Reuses the existing upr_status_enum type created with upr_reports. Every statement is
 * guarded so the migration can run against a database where the table already exists.
 *
 * Existing reports get no backfilled history: their past changes were never recorded.
 */
export class Migration20261203010000_CreateUprReportStatusHistory extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `create table if not exists "upr_report_status_history" ("id" uuid not null default gen_random_uuid(), "report_id" uuid not null, "from_status" "upr_status_enum" null, "to_status" "upr_status_enum" not null, "changed_by" uuid not null, "remarks" text null, "created_at" timestamptz not null default now(), constraint "upr_report_status_history_pkey" primary key ("id"));`,
    );
    this.addSql(
      `create index if not exists "upr_report_status_history_changed_by_index" on "upr_report_status_history" ("changed_by");`,
    );
    this.addSql(
      `create index if not exists "upr_report_status_history_report_id_created_at_index" on "upr_report_status_history" ("report_id", "created_at");`,
    );
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'upr_report_status_history_report_id_foreign'
          and conrelid = '"upr_report_status_history"'::regclass
      ) then
        alter table "upr_report_status_history" add constraint "upr_report_status_history_report_id_foreign" foreign key ("report_id") references "upr_reports" ("id") on update cascade on delete cascade;
      end if;
    end $$;`);
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'upr_report_status_history_changed_by_foreign'
          and conrelid = '"upr_report_status_history"'::regclass
      ) then
        alter table "upr_report_status_history" add constraint "upr_report_status_history_changed_by_foreign" foreign key ("changed_by") references "users" ("id") on update cascade on delete restrict;
      end if;
    end $$;`);
  }

  override async down(): Promise<void> {
    // The enum type is shared with upr_reports, so it is left in place.
    this.addSql(`drop table if exists "upr_report_status_history" cascade;`);
  }
}
