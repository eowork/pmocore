import { Migration } from '@mikro-orm/migrations';

/**
 * UPR format 2, Annex D.2, D.3, D.4 and D.6: fund utilization tables.
 *
 *  - upr_fund_utilizations: one row per program/project line. section says which table
 *    it is printed in (RAF_PROGRAM, LFP, IGF_PROGRAM, BRF, EFP). Stores allotment,
 *    target, obligation and disbursement; the percentage columns and TOTAL rows are
 *    computed when the PDF is built.
 *  - name is required except for BRF, which has a single unnamed row per report
 *    (partial unique index uq_upr_fund_utilizations_brf).
 *  - upr_fund_utilization_section_enum: RAF_PROGRAM | LFP | IGF_PROGRAM | BRF | EFP.
 */
export class Migration20261221030000_UprFundUtilizations extends Migration {
  override up(): void | Promise<void> {
    this.addSql(
      `create type "upr_fund_utilization_section_enum" as enum ('RAF_PROGRAM', 'LFP', 'IGF_PROGRAM', 'BRF', 'EFP');`,
    );
    this.addSql(
      `create table "upr_fund_utilizations" ("id" uuid not null default gen_random_uuid(), "report_id" uuid not null, "section" "upr_fund_utilization_section_enum" not null, "name" text null, "allotment" decimal(15,2) null, "target" decimal(15,2) null, "obligation" decimal(15,2) null, "disbursement" decimal(15,2) null, "sort_order" int not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "upr_fund_utilizations_pkey" primary key ("id"), constraint upr_fund_utilizations_disbursement_check check ("disbursement" >= 0), constraint upr_fund_utilizations_obligation_check check ("obligation" >= 0), constraint upr_fund_utilizations_target_check check ("target" >= 0), constraint upr_fund_utilizations_allotment_check check ("allotment" >= 0), constraint upr_fund_utilizations_name_check check ("section" = 'BRF' or "name" is not null));`,
    );
    this.addSql(
      `create index "upr_fund_utilizations_report_order_index" on "upr_fund_utilizations" ("report_id", "section", "sort_order");`,
    );
    this.addSql(
      `create unique index "uq_upr_fund_utilizations_brf" on "upr_fund_utilizations" ("report_id") where "section" = 'BRF' and "deleted_at" is null;`,
    );
    this.addSql(
      `alter table "upr_fund_utilizations" add constraint "upr_fund_utilizations_report_id_foreign" foreign key ("report_id") references "upr_reports" ("id") on update cascade on delete cascade;`,
    );
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "upr_fund_utilizations" cascade;`);
    this.addSql(`drop type if exists "upr_fund_utilization_section_enum";`);
  }
}
