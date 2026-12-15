import { Migration } from '@mikro-orm/migrations';

/**
 * cpes_material_indicators: replaces title (varchar 255) and description (text) with a
 * single indicator (text) column. Runs before
 * Migration20261215010000_SeedCpesMaterialIndicators.
 *
 * Existing rows keep their text: indicator is filled from title and description
 * (joined with ": " when both are set) before the old columns are dropped. down() puts
 * indicator back into both title (cut to 255 characters) and description.
 */
const TABLE = 'cpes_material_indicators';

export class Migration20261215005000_CpesMaterialIndicatorText extends Migration {
  override up(): void | Promise<void> {
    this.addSql(
      `alter table "${TABLE}" add column if not exists "indicator" text;`,
    );
    this.addSql(`
      update "${TABLE}"
      set "indicator" = concat_ws(': ', nullif(trim("title"), ''), nullif(trim("description"), ''))
      where "indicator" is null;
    `);
    this.addSql(
      `update "${TABLE}" set "indicator" = '' where "indicator" is null;`,
    );
    this.addSql(
      `alter table "${TABLE}" alter column "indicator" set not null;`,
    );
    this.addSql(`alter table "${TABLE}" drop column if exists "title";`);
    this.addSql(`alter table "${TABLE}" drop column if exists "description";`);
  }

  override down(): void | Promise<void> {
    this.addSql(
      `alter table "${TABLE}" add column if not exists "title" varchar(255);`,
    );
    this.addSql(
      `alter table "${TABLE}" add column if not exists "description" text;`,
    );
    this.addSql(`
      update "${TABLE}"
      set "title" = left("indicator", 255), "description" = "indicator"
      where "title" is null;
    `);
    this.addSql(`alter table "${TABLE}" alter column "title" set not null;`);
    this.addSql(
      `alter table "${TABLE}" alter column "description" set not null;`,
    );
    this.addSql(`alter table "${TABLE}" drop column if exists "indicator";`);
  }
}
