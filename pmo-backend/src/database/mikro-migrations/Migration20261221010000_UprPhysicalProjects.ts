import { Migration } from '@mikro-orm/migrations';

/**
 * UPR format 2, Annexes B and C: Status of Infrastructure Projects and Status of Repair,
 * Maintenance, and Fabrication Projects.
 *
 *  - upr_physical_projects: one row per project listed in a UPR report. annex says which
 *    annex it belongs to. A CHECK keeps the annex-specific columns consistent:
 *    INFRASTRUCTURE rows need funding_type and may use remarks and construction_project_id;
 *    REPAIR rows have no funding_type and may use details and repair_project_id.
 *  - upr_physical_annex_enum: INFRASTRUCTURE | REPAIR.
 *  - funding_type reuses upr_funding_type_enum from Migration20261221000000_UprRdieProjects.
 */
export class Migration20261221010000_UprPhysicalProjects extends Migration {
  override up(): void | Promise<void> {
    this.addSql(
      `create type "upr_physical_annex_enum" as enum ('INFRASTRUCTURE', 'REPAIR');`,
    );
    this.addSql(
      `create table "upr_physical_projects" ("id" uuid not null default gen_random_uuid(), "report_id" uuid not null, "annex" "upr_physical_annex_enum" not null, "funding_type" "upr_funding_type_enum" null, "fiscal_year" int not null, "title" text not null, "original_cost" decimal(15,2) null, "revised_cost" decimal(15,2) null, "revised_cost_vo_no" varchar(100) null, "date_started" date null, "contractor" varchar(255) null, "original_completion" date null, "revised_completion" date null, "revised_completion_vo_no" varchar(100) null, "status_target_pct" decimal(5,2) null, "status_actual_pct" decimal(5,2) null, "status_as_of" date null, "remarks" text null, "details" text null, "mov_link" text null, "construction_project_id" uuid null, "repair_project_id" uuid null, "sort_order" int not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "upr_physical_projects_pkey" primary key ("id"), constraint upr_physical_projects_revised_completion_check check ("revised_completion" >= "date_started"), constraint upr_physical_projects_original_completion_check check ("original_completion" >= "date_started"), constraint upr_physical_projects_revised_cost_check check ("revised_cost" >= 0), constraint upr_physical_projects_original_cost_check check ("original_cost" >= 0), constraint upr_physical_projects_status_actual_pct_check check ("status_actual_pct" >= 0 and "status_actual_pct" <= 100), constraint upr_physical_projects_status_target_pct_check check ("status_target_pct" >= 0 and "status_target_pct" <= 100), constraint upr_physical_projects_annex_fields_check check (("annex" = 'INFRASTRUCTURE' and "funding_type" is not null and "details" is null and "repair_project_id" is null) or ("annex" = 'REPAIR' and "funding_type" is null and "remarks" is null and "construction_project_id" is null)));`,
    );
    this.addSql(
      `create index "upr_physical_projects_construction_project_id_index" on "upr_physical_projects" ("construction_project_id");`,
    );
    this.addSql(
      `create index "upr_physical_projects_repair_project_id_index" on "upr_physical_projects" ("repair_project_id");`,
    );
    this.addSql(
      `create index "upr_physical_projects_report_order_index" on "upr_physical_projects" ("report_id", "annex", "fiscal_year", "funding_type", "sort_order");`,
    );
    this.addSql(
      `alter table "upr_physical_projects" add constraint "upr_physical_projects_report_id_foreign" foreign key ("report_id") references "upr_reports" ("id") on update cascade on delete cascade;`,
    );
    this.addSql(
      `alter table "upr_physical_projects" add constraint "upr_physical_projects_construction_project_id_foreign" foreign key ("construction_project_id") references "construction_projects" ("id") on update cascade on delete set null;`,
    );
    this.addSql(
      `alter table "upr_physical_projects" add constraint "upr_physical_projects_repair_project_id_foreign" foreign key ("repair_project_id") references "repair_projects" ("id") on update cascade on delete set null;`,
    );
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "upr_physical_projects" cascade;`);
    this.addSql(`drop type if exists "upr_physical_annex_enum";`);
  }
}
