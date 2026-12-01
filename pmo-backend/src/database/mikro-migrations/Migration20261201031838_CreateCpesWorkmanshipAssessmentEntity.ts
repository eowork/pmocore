import { Migration } from '@mikro-orm/migrations';

/**
 * CPES 5/8 — cpes_workmanship_assessments.
 *
 * Depends on: workmanship_fields (1/8), cpes_evaluations (4/8).
 */
export class Migration20261201031838_CreateCpesWorkmanshipAssessmentEntity extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `create table if not exists "cpes_workmanship_assessments" ("id" uuid not null default gen_random_uuid(), "cpes_id" uuid not null, "workmanship_field_id" uuid not null, "result" jsonb null, "factor" decimal(10,2) null, "score" decimal(10,2) null, "evaluator_id" uuid not null, "remarks" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), constraint "cpes_workmanship_assessments_pkey" primary key ("id"));`,
    );
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'cpes_workmanship_assessments_cpes_id_workmanship__53f40_unique'
          and conrelid = '"cpes_workmanship_assessments"'::regclass
      ) then
        alter table "cpes_workmanship_assessments" add constraint "cpes_workmanship_assessments_cpes_id_workmanship__53f40_unique" unique ("cpes_id", "workmanship_field_id");
      end if;
    end $$;`);
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'cpes_workmanship_assessments_cpes_id_foreign'
          and conrelid = '"cpes_workmanship_assessments"'::regclass
      ) then
        alter table "cpes_workmanship_assessments" add constraint "cpes_workmanship_assessments_cpes_id_foreign" foreign key ("cpes_id") references "cpes_evaluations" ("id") on update cascade;
      end if;
    end $$;`);
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'cpes_workmanship_assessments_workmanship_field_id_foreign'
          and conrelid = '"cpes_workmanship_assessments"'::regclass
      ) then
        alter table "cpes_workmanship_assessments" add constraint "cpes_workmanship_assessments_workmanship_field_id_foreign" foreign key ("workmanship_field_id") references "workmanship_fields" ("id") on update cascade;
      end if;
    end $$;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "cpes_workmanship_assessments" cascade;`);
  }
}
