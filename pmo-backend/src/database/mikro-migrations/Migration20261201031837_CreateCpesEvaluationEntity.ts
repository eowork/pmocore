import { Migration } from '@mikro-orm/migrations';

/**
 * CPES 4/8 — cpes_evaluations.
 *
 * No foreign keys: construction_project_id and team_lead_id point into pre-existing
 * tables, which this schema keeps free of foreign keys. Referenced by
 * cpes_workmanship_assessments and corrective_action_requests.
 */
export class Migration20261201031837_CreateCpesEvaluationEntity extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `create table if not exists "cpes_evaluations" ("id" uuid not null default gen_random_uuid(), "construction_project_id" uuid not null, "location" varchar(255) not null, "date_of_visit" date not null, "team_lead_id" uuid not null, "implementing_office" varchar(255) not null, "status" text check ("status" in ('DRAFT', 'IN_PROGRESS', 'COMPLETED', 'APPROVED')) not null default 'DRAFT', "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), constraint "cpes_evaluations_pkey" primary key ("id"));`,
    );
    this.addSql(
      `create index if not exists "cpes_evaluations_construction_project_id_index" on "cpes_evaluations" ("construction_project_id");`,
    );
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "cpes_evaluations" cascade;`);
  }
}
