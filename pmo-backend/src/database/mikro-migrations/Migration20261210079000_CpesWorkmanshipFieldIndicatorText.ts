import { Migration } from '@mikro-orm/migrations';

/**
 * CPES — changes cpes_workmanship_fields.indicator from varchar(255) to text.
 *
 * Some ESH indicators are longer than 255 characters, so the column gets no length limit.
 * Existing values are kept. Runs before Migration20261210080000_SeedCpesHbwsWorkmanshipFields.
 *
 * down() goes back to varchar(255) and fails if any indicator is then over 255
 * characters, rather than cutting text off. No "using" cast on purpose: an explicit
 * ::varchar(255) cast silently truncates, while the implicit conversion raises an error.
 */
export class Migration20261210079000_CpesWorkmanshipFieldIndicatorText extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table "cpes_workmanship_fields" alter column "indicator" type text;`,
    );
  }

  override async down(): Promise<void> {
    this.addSql(
      `alter table "cpes_workmanship_fields" alter column "indicator" type varchar(255);`,
    );
  }
}
