import { Migration } from '@mikro-orm/migrations';

/**
 * CPES — adds cpes_workmanship_fields.category (@Enum(WorkmanshipCategory)): whether the
 * field is a MAJOR or MINOR item of work, or NONE.
 *
 * Stored as text with a check constraint, like the other CPES enums. Not null with
 * default 'NONE', so existing rows become NONE.
 *
 * Runs before Migration20261210080000_SeedCpesHbwsWorkmanshipFields, which sets this
 * column.
 */
export class Migration20261210075000_CpesWorkmanshipFieldCategory extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table "cpes_workmanship_fields" add column if not exists "category" text check ("category" in ('MAJOR', 'MINOR', 'NONE')) not null default 'NONE';`,
    );
  }

  override async down(): Promise<void> {
    this.addSql(
      `alter table "cpes_workmanship_fields" drop column if exists "category";`,
    );
  }
}
