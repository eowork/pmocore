import { Migration } from '@mikro-orm/migrations';

/**
 * CPES — widens cpes_workmanship_fields.indicator from varchar(100) to varchar(255).
 *
 * Some HBWS indicators are longer than 100 characters. Widening keeps every existing
 * value. Runs before Migration20261210080000_SeedCpesHbwsWorkmanshipFields, which needs
 * the longer column.
 *
 * down() narrows it back and fails if any indicator is then over 100 characters, rather
 * than cutting text off.
 */
export class Migration20261210078000_CpesWorkmanshipFieldIndicatorLength extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table "cpes_workmanship_fields" alter column "indicator" type varchar(255);`,
    );
  }

  override async down(): Promise<void> {
    this.addSql(
      // No "using" cast on purpose: an explicit ::varchar(100) cast silently truncates,
      // while the implicit conversion raises an error on a value that does not fit.
      `alter table "cpes_workmanship_fields" alter column "indicator" type varchar(100);`,
    );
  }
}
