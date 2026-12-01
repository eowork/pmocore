import { Migration } from '@mikro-orm/migrations';

/**
 * CPES — link evaluator / team lead columns to users.
 *
 * cpes_evaluations.team_lead_id, cpes_workmanship_assessments.evaluator_id and
 * cpes_material_assessments.evaluator_id become @ManyToOne(() => User). The columns
 * themselves are unchanged (same name, uuid, not null); only the foreign keys are new.
 *
 * Adding a foreign key fails if any row already holds an id with no matching user, so
 * clear or fix such rows first. The CPES tables are new, so they are expected to be empty.
 */
export class Migration20261201060000_AddCpesUserForeignKeys extends Migration {
  override async up(): Promise<void> {
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'cpes_evaluations_team_lead_id_foreign'
          and conrelid = '"cpes_evaluations"'::regclass
      ) then
        alter table "cpes_evaluations" add constraint "cpes_evaluations_team_lead_id_foreign" foreign key ("team_lead_id") references "users" ("id") on update cascade;
      end if;
    end $$;`);
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'cpes_workmanship_assessments_evaluator_id_foreign'
          and conrelid = '"cpes_workmanship_assessments"'::regclass
      ) then
        alter table "cpes_workmanship_assessments" add constraint "cpes_workmanship_assessments_evaluator_id_foreign" foreign key ("evaluator_id") references "users" ("id") on update cascade;
      end if;
    end $$;`);
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'cpes_material_assessments_evaluator_id_foreign'
          and conrelid = '"cpes_material_assessments"'::regclass
      ) then
        alter table "cpes_material_assessments" add constraint "cpes_material_assessments_evaluator_id_foreign" foreign key ("evaluator_id") references "users" ("id") on update cascade;
      end if;
    end $$;`);
  }

  override async down(): Promise<void> {
    this.addSql(
      `alter table "cpes_material_assessments" drop constraint if exists "cpes_material_assessments_evaluator_id_foreign";`,
    );
    this.addSql(
      `alter table "cpes_workmanship_assessments" drop constraint if exists "cpes_workmanship_assessments_evaluator_id_foreign";`,
    );
    this.addSql(
      `alter table "cpes_evaluations" drop constraint if exists "cpes_evaluations_team_lead_id_foreign";`,
    );
  }
}
