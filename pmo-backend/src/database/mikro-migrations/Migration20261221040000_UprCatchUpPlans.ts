import { Migration } from '@mikro-orm/migrations';

/**
 * UPR format 2, Annex D.5: Catch-up Plan for Financial, Reasons for Underspending,
 * Facilitating Factors, and Ways Forward.
 *
 *  - upr_catch_up_plans: one row per line under Current or Continuing Appropriations,
 *    with PS/MOOE/CO amounts for appropriations, allotment and unreleased (entered, not
 *    derived) plus four narrative columns. TOTAL columns are computed in the PDF.
 *  - upr_appropriation_type_enum: CURRENT | CONTINUING.
 */
export class Migration20261221040000_UprCatchUpPlans extends Migration {
  override up(): void | Promise<void> {
    this.addSql(
      `create type "upr_appropriation_type_enum" as enum ('CURRENT', 'CONTINUING');`,
    );
    this.addSql(
      `create table "upr_catch_up_plans" ("id" uuid not null default gen_random_uuid(), "report_id" uuid not null, "appropriation_type" "upr_appropriation_type_enum" not null, "fiscal_year" int not null, "appropriation_ps" decimal(15,2) null, "appropriation_mooe" decimal(15,2) null, "appropriation_co" decimal(15,2) null, "allotment_ps" decimal(15,2) null, "allotment_mooe" decimal(15,2) null, "allotment_co" decimal(15,2) null, "unreleased_ps" decimal(15,2) null, "unreleased_mooe" decimal(15,2) null, "unreleased_co" decimal(15,2) null, "reasons_underspending" text null, "catch_up_plans" text null, "facilitating_factors" text null, "ways_forward" text null, "sort_order" int not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "upr_catch_up_plans_pkey" primary key ("id"), constraint upr_catch_up_plans_amounts_check check ("appropriation_ps" >= 0 and "appropriation_mooe" >= 0 and "appropriation_co" >= 0 and "allotment_ps" >= 0 and "allotment_mooe" >= 0 and "allotment_co" >= 0 and "unreleased_ps" >= 0 and "unreleased_mooe" >= 0 and "unreleased_co" >= 0));`,
    );
    this.addSql(
      `create index "upr_catch_up_plans_report_order_index" on "upr_catch_up_plans" ("report_id", "appropriation_type", "sort_order");`,
    );
    this.addSql(
      `alter table "upr_catch_up_plans" add constraint "upr_catch_up_plans_report_id_foreign" foreign key ("report_id") references "upr_reports" ("id") on update cascade on delete cascade;`,
    );
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "upr_catch_up_plans" cascade;`);
    this.addSql(`drop type if exists "upr_appropriation_type_enum";`);
  }
}
