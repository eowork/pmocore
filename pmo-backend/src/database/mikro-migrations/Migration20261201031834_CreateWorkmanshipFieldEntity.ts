import { Migration } from '@mikro-orm/migrations';

/**
 * CPES 1/8 — workmanship_fields.
 *
 * No dependencies. Referenced by workmanship_material_requirements and
 * cpes_workmanship_assessments, so it must run before both.
 *
 * Guarded (if not exists) per mikro-migrations/README.md.
 */
export class Migration20261201031834_CreateWorkmanshipFieldEntity extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `create table if not exists "workmanship_fields" ("id" uuid not null default gen_random_uuid(), "item_title" varchar(255) not null, "item_code" varchar(50) not null, "sub_item_code" varchar(50) null, "result_type" varchar(100) not null, "workmanship_type" varchar(100) not null, "indicator" varchar(100) null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), constraint "workmanship_fields_pkey" primary key ("id"));`,
    );
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "workmanship_fields" cascade;`);
  }
}
