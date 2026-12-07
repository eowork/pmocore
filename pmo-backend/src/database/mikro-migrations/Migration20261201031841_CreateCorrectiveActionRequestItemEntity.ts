import { Migration } from '@mikro-orm/migrations';

/**
 * CPES 8/8 — corrective_action_request_items.
 *
 * Depends on: corrective_action_requests (7/8), cpes_workmanship_assessments (5/8),
 * cpes_material_assessments (6/8). The check constraint ships inside create table, so
 * it is covered by the same if-not-exists guard.
 */
export class Migration20261201031841_CreateCorrectiveActionRequestItemEntity extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `create table if not exists "corrective_action_request_items" ("id" uuid not null default gen_random_uuid(), "car_id" uuid not null, "workmanship_assessment_id" uuid null, "material_assessment_id" uuid null, "findings" text not null, "recommendation" text not null, "location" varchar(255) null, "proposed_corrective_date" date null, "corrective_action_taken" text null, "verification_remarks" text null, "status" text check ("status" in ('OPEN', 'IN_PROGRESS', 'SUBMITTED', 'VERIFIED', 'REJECTED')) not null default 'OPEN', "verified_by_id" uuid null, "verified_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), constraint "corrective_action_request_items_pkey" primary key ("id"), constraint corrective_action_request_items_single_target_check check ((workmanship_assessment_id IS NOT NULL) <> (material_assessment_id IS NOT NULL)));`,
    );
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'corrective_action_request_items_car_id_foreign'
          and conrelid = '"corrective_action_request_items"'::regclass
      ) then
        alter table "corrective_action_request_items" add constraint "corrective_action_request_items_car_id_foreign" foreign key ("car_id") references "corrective_action_requests" ("id") on update cascade;
      end if;
    end $$;`);
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'corrective_action_request_items_workmanship_asse_8e683_foreign'
          and conrelid = '"corrective_action_request_items"'::regclass
      ) then
        alter table "corrective_action_request_items" add constraint "corrective_action_request_items_workmanship_asse_8e683_foreign" foreign key ("workmanship_assessment_id") references "cpes_workmanship_assessments" ("id") on update cascade on delete set null;
      end if;
    end $$;`);
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'corrective_action_request_items_material_assessment_id_foreign'
          and conrelid = '"corrective_action_request_items"'::regclass
      ) then
        alter table "corrective_action_request_items" add constraint "corrective_action_request_items_material_assessment_id_foreign" foreign key ("material_assessment_id") references "cpes_material_assessments" ("id") on update cascade on delete set null;
      end if;
    end $$;`);
  }

  override async down(): Promise<void> {
    this.addSql(
      `drop table if exists "corrective_action_request_items" cascade;`,
    );
  }
}
