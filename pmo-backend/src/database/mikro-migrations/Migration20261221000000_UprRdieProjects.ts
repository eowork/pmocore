import { Migration } from '@mikro-orm/migrations';

/**
 * UPR format 2, Annex A: Status of Research and Development, Innovation and Extension
 * Projects.
 *
 *  - upr_rdie_projects: one row per project listed in a UPR report, grouped in the PDF by
 *    category (research / extension), fiscal_year, then funding_type (local / external).
 *  - upr_rdie_category_enum: RESEARCH | EXTENSION.
 *  - upr_funding_type_enum: LOCAL | EXTERNAL. Shared with the Annex B table that follows.
 */
export class Migration20261221000000_UprRdieProjects extends Migration {
  override up(): void | Promise<void> {
    this.addSql(
      `create type "upr_rdie_category_enum" as enum ('RESEARCH', 'EXTENSION');`,
    );
    this.addSql(
      `create type "upr_funding_type_enum" as enum ('LOCAL', 'EXTERNAL');`,
    );
    this.addSql(
      `create table "upr_rdie_projects" ("id" uuid not null default gen_random_uuid(), "report_id" uuid not null, "category" "upr_rdie_category_enum" not null, "funding_type" "upr_funding_type_enum" not null, "fiscal_year" int not null, "title" text not null, "total_cost" decimal(15,2) null, "funding_source" varchar(255) null, "proponent" varchar(255) null, "date_started" date null, "target_completion" date null, "status_target_pct" decimal(5,2) null, "status_actual_pct" decimal(5,2) null, "status_as_of" date null, "major_accomplishments" text null, "remarks" text null, "mov_link" text null, "sort_order" int not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "upr_rdie_projects_pkey" primary key ("id"), constraint upr_rdie_projects_total_cost_check check ("total_cost" >= 0), constraint upr_rdie_projects_dates_check check ("target_completion" >= "date_started"), constraint upr_rdie_projects_status_actual_pct_check check ("status_actual_pct" >= 0 and "status_actual_pct" <= 100), constraint upr_rdie_projects_status_target_pct_check check ("status_target_pct" >= 0 and "status_target_pct" <= 100));`,
    );
    this.addSql(
      `create index "upr_rdie_projects_report_order_index" on "upr_rdie_projects" ("report_id", "category", "fiscal_year", "funding_type", "sort_order");`,
    );
    this.addSql(
      `alter table "upr_rdie_projects" add constraint "upr_rdie_projects_report_id_foreign" foreign key ("report_id") references "upr_reports" ("id") on update cascade on delete cascade;`,
    );
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "upr_rdie_projects" cascade;`);
    this.addSql(`drop type if exists "upr_funding_type_enum";`);
    this.addSql(`drop type if exists "upr_rdie_category_enum";`);
  }
}
