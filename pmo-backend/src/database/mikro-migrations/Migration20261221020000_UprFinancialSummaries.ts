import { Migration } from '@mikro-orm/migrations';

/**
 * UPR format 2, Annex D.1: Summary of Obligations and Disbursements.
 *
 *  - upr_financial_summaries: one row per report, fund and expense class (at most 9).
 *    Stores allocation, obligation and disbursement; BUR, disbursement rate and grand
 *    totals are computed when the PDF is built. Unique (report_id, fund, expense_class).
 *  - upr_fund_enum: RAF | IGF | BRF.
 *  - upr_expense_class_enum: PS | MOOE | CO. Both reused by the later Annex D tables.
 */
export class Migration20261221020000_UprFinancialSummaries extends Migration {
  override up(): void | Promise<void> {
    this.addSql(`create type "upr_fund_enum" as enum ('RAF', 'IGF', 'BRF');`);
    this.addSql(
      `create type "upr_expense_class_enum" as enum ('PS', 'MOOE', 'CO');`,
    );
    this.addSql(
      `create table "upr_financial_summaries" ("id" uuid not null default gen_random_uuid(), "report_id" uuid not null, "fund" "upr_fund_enum" not null, "expense_class" "upr_expense_class_enum" not null, "allocation" decimal(15,2) null, "obligation" decimal(15,2) null, "disbursement" decimal(15,2) null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), constraint "upr_financial_summaries_pkey" primary key ("id"), constraint upr_financial_summaries_disbursement_check check ("disbursement" >= 0), constraint upr_financial_summaries_obligation_check check ("obligation" >= 0), constraint upr_financial_summaries_allocation_check check ("allocation" >= 0));`,
    );
    this.addSql(
      `alter table "upr_financial_summaries" add constraint "upr_financial_summaries_report_fund_class_unique" unique ("report_id", "fund", "expense_class");`,
    );
    this.addSql(
      `alter table "upr_financial_summaries" add constraint "upr_financial_summaries_report_id_foreign" foreign key ("report_id") references "upr_reports" ("id") on update cascade on delete cascade;`,
    );
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "upr_financial_summaries" cascade;`);
    this.addSql(`drop type if exists "upr_expense_class_enum";`);
    this.addSql(`drop type if exists "upr_fund_enum";`);
  }
}
