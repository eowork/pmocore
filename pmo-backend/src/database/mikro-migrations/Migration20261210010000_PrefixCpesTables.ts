import { Migration } from '@mikro-orm/migrations';

/**
 * CPES — prefix the remaining CPES tables with cpes_.
 *
 *   materials                         -> cpes_materials
 *   corrective_action_requests        -> cpes_corrective_action_requests
 *   corrective_action_request_items   -> cpes_corrective_action_request_items
 *   workmanship_fields                -> cpes_workmanship_fields
 *   workmanship_material_requirements -> cpes_workmanship_material_requirements
 *
 * Renaming a table keeps its rows, and foreign keys from other tables follow it.
 * Postgres does not rename the table's own constraints, so they are renamed here to
 * the names MikroORM derives from the new table names. Otherwise the next schema diff
 * would try to drop and recreate every one of them. Primary key and unique constraints
 * bring their backing indexes along. Names longer than 63 characters use MikroORM's
 * truncate-and-hash form. The one exception is the enum check: MikroORM refers to it
 * by its full name, so Postgres truncates it the same way on both sides.
 *
 * Every step checks first, so a partly applied run can be re-run.
 */
type TableRename = {
  from: string;
  to: string;
  constraints: Array<[from: string, to: string]>;
};

const TABLES: TableRename[] = [
  {
    from: 'workmanship_fields',
    to: 'cpes_workmanship_fields',
    constraints: [['workmanship_fields_pkey', 'cpes_workmanship_fields_pkey']],
  },
  {
    from: 'materials',
    to: 'cpes_materials',
    constraints: [
      ['materials_pkey', 'cpes_materials_pkey'],
      ['materials_material_code_unique', 'cpes_materials_material_code_unique'],
    ],
  },
  {
    from: 'workmanship_material_requirements',
    to: 'cpes_workmanship_material_requirements',
    constraints: [
      [
        'workmanship_material_requirements_pkey',
        'cpes_workmanship_material_requirements_pkey',
      ],
      [
        'workmanship_material_requirements_workmanship_fie_8f1a3_unique',
        'cpes_workmanship_material_requirements_workmanshi_4fbde_unique',
      ],
      [
        'workmanship_material_requirements_workmanship_field_id_foreign',
        'cpes_workmanship_material_requirements_workmansh_e4c10_foreign',
      ],
      [
        'workmanship_material_requirements_material_id_foreign',
        'cpes_workmanship_material_requirements_material_id_foreign',
      ],
      [
        'workmanship_material_requirements_default_applicability_check',
        'cpes_workmanship_material_requirements_default_applicability_check',
      ],
    ],
  },
  {
    from: 'corrective_action_requests',
    to: 'cpes_corrective_action_requests',
    constraints: [
      [
        'corrective_action_requests_pkey',
        'cpes_corrective_action_requests_pkey',
      ],
      [
        'corrective_action_requests_car_number_unique',
        'cpes_corrective_action_requests_car_number_unique',
      ],
      [
        'corrective_action_requests_cpes_id_foreign',
        'cpes_corrective_action_requests_cpes_id_foreign',
      ],
      [
        'corrective_action_requests_issued_by_id_foreign',
        'cpes_corrective_action_requests_issued_by_id_foreign',
      ],
      [
        'corrective_action_requests_status_check',
        'cpes_corrective_action_requests_status_check',
      ],
    ],
  },
  {
    from: 'corrective_action_request_items',
    to: 'cpes_corrective_action_request_items',
    constraints: [
      [
        'corrective_action_request_items_pkey',
        'cpes_corrective_action_request_items_pkey',
      ],
      [
        'corrective_action_request_items_car_id_foreign',
        'cpes_corrective_action_request_items_car_id_foreign',
      ],
      [
        'corrective_action_request_items_workmanship_asse_8e683_foreign',
        'cpes_corrective_action_request_items_workmanship_4a976_foreign',
      ],
      [
        'corrective_action_request_items_material_assessment_id_foreign',
        'cpes_corrective_action_request_items_material_as_848a9_foreign',
      ],
      [
        'corrective_action_request_items_verified_by_id_foreign',
        'cpes_corrective_action_request_items_verified_by_id_foreign',
      ],
      [
        'corrective_action_request_items_status_check',
        'cpes_corrective_action_request_items_status_check',
      ],
      [
        'corrective_action_request_items_single_target_check',
        'cpes_corrective_action_request_items_single_target_check',
      ],
    ],
  },
];

export class Migration20261210010000_PrefixCpesTables extends Migration {
  override async up(): Promise<void> {
    for (const table of TABLES) {
      this.renameTable(table.from, table.to);
      for (const [from, to] of table.constraints) {
        this.renameConstraint(table.to, from, to);
      }
    }
  }

  override async down(): Promise<void> {
    for (const table of [...TABLES].reverse()) {
      for (const [from, to] of table.constraints) {
        this.renameConstraint(table.to, to, from);
      }
      this.renameTable(table.to, table.from);
    }
  }

  private renameTable(from: string, to: string): void {
    this.addSql(`do $$ begin
      if to_regclass('public."${from}"') is not null
        and to_regclass('public."${to}"') is null then
        alter table "${from}" rename to "${to}";
      end if;
    end $$;`);
  }

  // left(..., 63): Postgres stores identifiers truncated to 63 bytes, and conname is
  // compared as text, so a longer name would otherwise never match.
  private renameConstraint(table: string, from: string, to: string): void {
    this.addSql(`do $$ begin
      if exists (
        select 1 from pg_constraint
        where conname = left('${from}', 63)
          and conrelid = to_regclass('public."${table}"')
      ) then
        alter table "${table}" rename constraint "${from}" to "${to}";
      end if;
    end $$;`);
  }
}
