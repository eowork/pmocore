import { Migration } from '@mikro-orm/migrations';

/**
 * CPES — link corrective-action issuer / verifier columns to users.
 *
 * corrective_action_requests.issued_by_id and corrective_action_request_items.verified_by_id
 * become @ManyToOne(() => User). The columns are unchanged; only the foreign keys are new.
 * verified_by_id is nullable, so deleting the verifier clears it (on delete set null).
 *
 * Adding a foreign key fails if any row already holds an id with no matching user.
 */
export class Migration20261201070000_AddCarUserForeignKeys extends Migration {
  override async up(): Promise<void> {
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'corrective_action_requests_issued_by_id_foreign'
          and conrelid = '"corrective_action_requests"'::regclass
      ) then
        alter table "corrective_action_requests" add constraint "corrective_action_requests_issued_by_id_foreign" foreign key ("issued_by_id") references "users" ("id") on update cascade;
      end if;
    end $$;`);
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'corrective_action_request_items_verified_by_id_foreign'
          and conrelid = '"corrective_action_request_items"'::regclass
      ) then
        alter table "corrective_action_request_items" add constraint "corrective_action_request_items_verified_by_id_foreign" foreign key ("verified_by_id") references "users" ("id") on update cascade on delete set null;
      end if;
    end $$;`);
  }

  override async down(): Promise<void> {
    this.addSql(
      `alter table "corrective_action_request_items" drop constraint if exists "corrective_action_request_items_verified_by_id_foreign";`,
    );
    this.addSql(
      `alter table "corrective_action_requests" drop constraint if exists "corrective_action_requests_issued_by_id_foreign";`,
    );
  }
}
