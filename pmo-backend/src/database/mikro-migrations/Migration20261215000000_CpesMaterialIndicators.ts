import { Migration } from '@mikro-orm/migrations';

/**
 * Replaces cpes_materials with cpes_material_indicators.
 *
 *  - cpes_material_indicators: predefined CPES material indicators (01..06).
 *  - cpes_workmanship_material_requirements: material_id -> material_indicator_id.
 *    A requirement now says which material indicator a workmanship field is
 *    evaluated against. Unique (workmanship_field_id, material_indicator_id).
 *  - cpes_material_assessments: material_id -> material_requirement_id.
 *    An assessment scores one requirement of the workmanship field.
 *    Unique (workmanship_assessment_id, material_requirement_id).
 *  - cpes_materials is dropped.
 *
 * Old material ids cannot be mapped to indicators, so up() refuses to run while
 * requirement or material assessment rows exist. down() refuses for the same
 * reason in reverse.
 */
const REQ = 'cpes_workmanship_material_requirements';
const ASMT = 'cpes_material_assessments';
const IND = 'cpes_material_indicators';

const REQ_OLD_UNIQUE = `${REQ}_workmanshi_4fbde_unique`;
const REQ_NEW_UNIQUE = `${REQ}_workmanshi_9d978_unique`;
const REQ_OLD_FK = `${REQ}_material_id_foreign`;
const REQ_NEW_FK = `${REQ}_material__5856d_foreign`;

const ASMT_OLD_UNIQUE = `${ASMT}_workmanship_assessment__046ed_unique`;
const ASMT_NEW_UNIQUE = `${ASMT}_workmanship_assessment__a656e_unique`;
const ASMT_OLD_FK = `${ASMT}_material_id_foreign`;
const ASMT_NEW_FK = `${ASMT}_material_requirement_id_foreign`;

function assertEmpty(direction: string): string {
  return `do $$
begin
  if exists (select 1 from "${REQ}") or exists (select 1 from "${ASMT}") then
    raise exception '${direction}: "${REQ}" or "${ASMT}" has rows; material references cannot be remapped automatically. Clear or migrate them first.';
  end if;
end $$;`;
}

export class Migration20261215000000_CpesMaterialIndicators extends Migration {
  override up(): void | Promise<void> {
    this.addSql(assertEmpty('CpesMaterialIndicators up'));

    this.addSql(
      `create table if not exists "${IND}" ("id" serial primary key, "indicator_code" varchar(10) not null, "title" varchar(255) not null, "description" text not null, "is_active" boolean not null default true, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now());`,
    );
    this.addSql(
      `alter table "${IND}" drop constraint if exists "${IND}_indicator_code_unique";`,
    );
    this.addSql(
      `alter table "${IND}" add constraint "${IND}_indicator_code_unique" unique ("indicator_code");`,
    );

    // Requirements: material -> material indicator.
    this.addSql(
      `alter table "${REQ}" drop constraint if exists "${REQ_OLD_UNIQUE}";`,
    );
    this.addSql(
      `alter table "${REQ}" drop constraint if exists "${REQ_OLD_FK}";`,
    );
    this.addSql(`alter table "${REQ}" drop column if exists "material_id";`);
    this.addSql(
      `alter table "${REQ}" add column "material_indicator_id" int not null;`,
    );
    this.addSql(
      `alter table "${REQ}" add constraint "${REQ_NEW_FK}" foreign key ("material_indicator_id") references "${IND}" ("id") on update cascade;`,
    );
    this.addSql(
      `alter table "${REQ}" add constraint "${REQ_NEW_UNIQUE}" unique ("workmanship_field_id", "material_indicator_id");`,
    );

    // Material assessments: material -> workmanship material requirement.
    this.addSql(
      `alter table "${ASMT}" drop constraint if exists "${ASMT_OLD_UNIQUE}";`,
    );
    this.addSql(
      `alter table "${ASMT}" drop constraint if exists "${ASMT_OLD_FK}";`,
    );
    this.addSql(
      `alter table "${ASMT}" rename column "material_id" to "material_requirement_id";`,
    );
    this.addSql(
      `alter table "${ASMT}" add constraint "${ASMT_NEW_FK}" foreign key ("material_requirement_id") references "${REQ}" ("id") on update cascade;`,
    );
    this.addSql(
      `alter table "${ASMT}" add constraint "${ASMT_NEW_UNIQUE}" unique ("workmanship_assessment_id", "material_requirement_id");`,
    );

    this.addSql(`drop table if exists "cpes_materials";`);
  }

  override down(): void | Promise<void> {
    this.addSql(assertEmpty('CpesMaterialIndicators down'));

    this.addSql(
      `create table if not exists "cpes_materials" ("id" uuid not null default gen_random_uuid(), "material_code" varchar(100) not null, "item_code" varchar(50) not null, "indicator" int not null, "material_title" varchar(255) not null, "description" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), constraint "cpes_materials_pkey" primary key ("id"));`,
    );
    this.addSql(
      `alter table "cpes_materials" add constraint "cpes_materials_material_code_unique" unique ("material_code");`,
    );

    this.addSql(
      `alter table "${ASMT}" drop constraint if exists "${ASMT_NEW_UNIQUE}";`,
    );
    this.addSql(
      `alter table "${ASMT}" drop constraint if exists "${ASMT_NEW_FK}";`,
    );
    this.addSql(
      `alter table "${ASMT}" rename column "material_requirement_id" to "material_id";`,
    );
    this.addSql(
      `alter table "${ASMT}" add constraint "${ASMT_OLD_FK}" foreign key ("material_id") references "cpes_materials" ("id") on update cascade;`,
    );
    this.addSql(
      `alter table "${ASMT}" add constraint "${ASMT_OLD_UNIQUE}" unique ("workmanship_assessment_id", "material_id");`,
    );

    this.addSql(
      `alter table "${REQ}" drop constraint if exists "${REQ_NEW_UNIQUE}";`,
    );
    this.addSql(
      `alter table "${REQ}" drop constraint if exists "${REQ_NEW_FK}";`,
    );
    this.addSql(
      `alter table "${REQ}" drop column if exists "material_indicator_id";`,
    );
    this.addSql(`alter table "${REQ}" add column "material_id" uuid not null;`);
    this.addSql(
      `alter table "${REQ}" add constraint "${REQ_OLD_FK}" foreign key ("material_id") references "cpes_materials" ("id") on update cascade;`,
    );
    this.addSql(
      `alter table "${REQ}" add constraint "${REQ_OLD_UNIQUE}" unique ("workmanship_field_id", "material_id");`,
    );

    this.addSql(`drop table if exists "${IND}";`);
  }
}
