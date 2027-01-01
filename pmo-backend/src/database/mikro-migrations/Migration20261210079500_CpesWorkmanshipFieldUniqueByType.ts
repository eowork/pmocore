import { Migration } from '@mikro-orm/migrations';

const TABLE = 'cpes_workmanship_fields';
const OLD_UNIQUE =
  'cpes_workmanship_fields_item_code_sub_item_code_category_unique';
// MikroORM's name for the 4-column key, shortened to fit Postgres' 63-character limit.
const NEW_UNIQUE =
  'cpes_workmanship_fields_workmanship_type_item_cod_a1227_unique';

/**
 * CPES — adds workmanship_type to the cpes_workmanship_fields unique key, which becomes
 * (workmanship_type, item_code, sub_item_code, category).
 *
 * Before this, HBWS, IRWS, SDWS and RBWS shared one key, so a seeder for one type
 * silently skipped any row whose item code, sub-item code and category another type
 * already used. Each type now has its own codes.
 *
 * Replaces the key added by Migration20261210077000_CpesWorkmanshipFieldUnique. Runs
 * before the HBWS and IRWS seeders, which check for existing rows by the same key.
 *
 * down() restores the old 3-column key. It fails if two types then share an item code,
 * sub-item code and category; remove those rows first.
 */
export class Migration20261210079500_CpesWorkmanshipFieldUniqueByType extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table "${TABLE}" drop constraint if exists "${OLD_UNIQUE}";`,
    );
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = '${NEW_UNIQUE}'
          and conrelid = to_regclass('public."${TABLE}"')
      ) then
        alter table "${TABLE}" add constraint "${NEW_UNIQUE}" unique ("workmanship_type", "item_code", "sub_item_code", "category");
      end if;
    end $$;`);
  }

  override async down(): Promise<void> {
    this.addSql(
      `alter table "${TABLE}" drop constraint if exists "${NEW_UNIQUE}";`,
    );
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = '${OLD_UNIQUE}'
          and conrelid = to_regclass('public."${TABLE}"')
      ) then
        alter table "${TABLE}" add constraint "${OLD_UNIQUE}" unique ("item_code", "sub_item_code", "category");
      end if;
    end $$;`);
  }
}
