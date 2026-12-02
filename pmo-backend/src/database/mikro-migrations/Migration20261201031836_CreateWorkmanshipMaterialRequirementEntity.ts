import { Migration } from '@mikro-orm/migrations';

/**
 * CPES 3/8 — workmanship_material_requirements.
 *
 * Depends on: workmanship_fields (1/8), materials (2/8).
 */
export class Migration20261201031836_CreateWorkmanshipMaterialRequirementEntity extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `create table if not exists "workmanship_material_requirements" ("id" uuid not null default gen_random_uuid(), "workmanship_field_id" uuid not null, "material_id" uuid not null, "default_applicability" text check ("default_applicability" in ('APPLICABLE', 'NOT_APPLICABLE')) not null default 'APPLICABLE', "sort_order" int not null default 0, "created_at" timestamptz not null default now(), constraint "workmanship_material_requirements_pkey" primary key ("id"));`,
    );
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'workmanship_material_requirements_workmanship_fie_8f1a3_unique'
          and conrelid = '"workmanship_material_requirements"'::regclass
      ) then
        alter table "workmanship_material_requirements" add constraint "workmanship_material_requirements_workmanship_fie_8f1a3_unique" unique ("workmanship_field_id", "material_id");
      end if;
    end $$;`);
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'workmanship_material_requirements_workmanship_field_id_foreign'
          and conrelid = '"workmanship_material_requirements"'::regclass
      ) then
        alter table "workmanship_material_requirements" add constraint "workmanship_material_requirements_workmanship_field_id_foreign" foreign key ("workmanship_field_id") references "workmanship_fields" ("id") on update cascade;
      end if;
    end $$;`);
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'workmanship_material_requirements_material_id_foreign'
          and conrelid = '"workmanship_material_requirements"'::regclass
      ) then
        alter table "workmanship_material_requirements" add constraint "workmanship_material_requirements_material_id_foreign" foreign key ("material_id") references "materials" ("id") on update cascade;
      end if;
    end $$;`);
  }

  override async down(): Promise<void> {
    this.addSql(
      `drop table if exists "workmanship_material_requirements" cascade;`,
    );
  }
}
