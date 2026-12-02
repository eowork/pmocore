import { Migration } from '@mikro-orm/migrations';

/**
 * CPES 6/8 — cpes_material_assessments.
 *
 * Depends on: materials (2/8), cpes_workmanship_assessments (5/8).
 */
export class Migration20261201031839_CreateCpesMaterialAssessmentEntity extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `create table if not exists "cpes_material_assessments" ("id" uuid not null default gen_random_uuid(), "workmanship_assessment_id" uuid not null, "material_id" uuid not null, "applicability_status" text check ("applicability_status" in ('APPLICABLE', 'NOT_APPLICABLE')) not null default 'APPLICABLE', "result" jsonb null, "factor" decimal(10,2) null, "score" decimal(10,2) null, "evaluator_id" uuid not null, "remarks" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), constraint "cpes_material_assessments_pkey" primary key ("id"));`,
    );
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'cpes_material_assessments_workmanship_assessment__046ed_unique'
          and conrelid = '"cpes_material_assessments"'::regclass
      ) then
        alter table "cpes_material_assessments" add constraint "cpes_material_assessments_workmanship_assessment__046ed_unique" unique ("workmanship_assessment_id", "material_id");
      end if;
    end $$;`);
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'cpes_material_assessments_workmanship_assessment_id_foreign'
          and conrelid = '"cpes_material_assessments"'::regclass
      ) then
        alter table "cpes_material_assessments" add constraint "cpes_material_assessments_workmanship_assessment_id_foreign" foreign key ("workmanship_assessment_id") references "cpes_workmanship_assessments" ("id") on update cascade;
      end if;
    end $$;`);
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'cpes_material_assessments_material_id_foreign'
          and conrelid = '"cpes_material_assessments"'::regclass
      ) then
        alter table "cpes_material_assessments" add constraint "cpes_material_assessments_material_id_foreign" foreign key ("material_id") references "materials" ("id") on update cascade;
      end if;
    end $$;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "cpes_material_assessments" cascade;`);
  }
}
