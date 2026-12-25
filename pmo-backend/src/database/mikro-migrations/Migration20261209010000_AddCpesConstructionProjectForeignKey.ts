import { Migration } from '@mikro-orm/migrations';

/**
 * CPES — link cpes_evaluations.construction_project_id to construction_projects.
 *
 * CpesEvaluation.constructionProjectId (plain uuid) becomes
 * @ManyToOne(() => ConstructionProject) constructionProject. The column itself is
 * unchanged (same name, uuid, not null, same index); only the foreign key is new.
 *
 * Adding the foreign key fails if any row holds an id with no matching construction
 * project, so clear or fix such rows first.
 */
export class Migration20261209010000_AddCpesConstructionProjectForeignKey extends Migration {
  override async up(): Promise<void> {
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'cpes_evaluations_construction_project_id_foreign'
          and conrelid = '"cpes_evaluations"'::regclass
      ) then
        alter table "cpes_evaluations" add constraint "cpes_evaluations_construction_project_id_foreign" foreign key ("construction_project_id") references "construction_projects" ("id") on update cascade;
      end if;
    end $$;`);
  }

  override async down(): Promise<void> {
    this.addSql(
      `alter table "cpes_evaluations" drop constraint if exists "cpes_evaluations_construction_project_id_foreign";`,
    );
  }
}
