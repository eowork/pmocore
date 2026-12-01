import { Migration } from '@mikro-orm/migrations';

/**
 * CPES 2/8 — materials.
 *
 * No dependencies. Referenced by workmanship_material_requirements and
 * cpes_material_assessments.
 */
export class Migration20261201031835_CreateMaterialEntity extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `create table if not exists "materials" ("id" uuid not null default gen_random_uuid(), "material_code" varchar(100) not null, "item_code" varchar(50) not null, "indicator" int not null, "material_title" varchar(255) not null, "description" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), constraint "materials_pkey" primary key ("id"));`,
    );
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'materials_material_code_unique'
          and conrelid = '"materials"'::regclass
      ) then
        alter table "materials" add constraint "materials_material_code_unique" unique ("material_code");
      end if;
    end $$;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "materials" cascade;`);
  }
}
