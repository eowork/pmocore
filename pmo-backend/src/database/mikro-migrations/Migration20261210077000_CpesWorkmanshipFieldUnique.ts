import { Migration } from '@mikro-orm/migrations';

/**
 * CPES — makes (item_code, sub_item_code, category) unique in cpes_workmanship_fields.
 *
 * A sub-item code can repeat within the same item when its category differs (MAJOR,
 * MINOR, NONE), so the code alone is not unique. Rows with a null sub_item_code never
 * conflict, because Postgres treats nulls as distinct.
 *
 * Adding the constraint fails if duplicates already exist, so remove them first.
 * Runs before Migration20261210080000_SeedCpesHbwsWorkmanshipFields, which relies on it.
 */
export class Migration20261210077000_CpesWorkmanshipFieldUnique extends Migration {
  override async up(): Promise<void> {
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'cpes_workmanship_fields_item_code_sub_item_code_category_unique'
          and conrelid = '"cpes_workmanship_fields"'::regclass
      ) then
        alter table "cpes_workmanship_fields" add constraint "cpes_workmanship_fields_item_code_sub_item_code_category_unique" unique ("item_code", "sub_item_code", "category");
      end if;
    end $$;`);
  }

  override async down(): Promise<void> {
    this.addSql(
      `alter table "cpes_workmanship_fields" drop constraint if exists "cpes_workmanship_fields_item_code_sub_item_code_category_unique";`,
    );
  }
}
