import { Migration } from '@mikro-orm/migrations';

/**
 * CPES — cpes_workmanship_fields.workmanship_type becomes @Enum(WorkmanshipType).
 *
 * The column changes from varchar(100) to text with a check constraint listing the
 * enum values (HBWS, IRWS, SDWS, RBWS), the same way MikroORM stores the other CPES
 * enums. Adding the check fails if any row already holds another value, so fix such
 * rows first.
 *
 * Only the workmanship_type statements are kept from the generated diff. The rest
 * (users rank_level check, upr_reports quarter check, module_type) is older drift
 * unrelated to this change.
 */
export class Migration20261210073845_CpesWorkmanshipTypeEnum extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table "cpes_workmanship_fields" alter column "workmanship_type" type text using ("workmanship_type"::text);`,
    );
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'cpes_workmanship_fields_workmanship_type_check'
          and conrelid = '"cpes_workmanship_fields"'::regclass
      ) then
        alter table "cpes_workmanship_fields" add constraint "cpes_workmanship_fields_workmanship_type_check" check ("workmanship_type" in ('HBWS', 'IRWS', 'SDWS', 'RBWS'));
      end if;
    end $$;`);
  }

  override async down(): Promise<void> {
    this.addSql(
      `alter table "cpes_workmanship_fields" drop constraint if exists "cpes_workmanship_fields_workmanship_type_check";`,
    );
    this.addSql(
      `alter table "cpes_workmanship_fields" alter column "workmanship_type" type varchar(100) using ("workmanship_type"::varchar(100));`,
    );
  }
}
