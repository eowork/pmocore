import { Migration } from '@mikro-orm/migrations';

/**
 * CPES 7/8 — corrective_action_requests.
 *
 * Depends on: cpes_evaluations (4/8). issued_by_id points into users, which keeps no
 * foreign keys in this schema.
 */
export class Migration20261201031840_CreateCorrectiveActionRequestEntity extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `create table if not exists "corrective_action_requests" ("id" uuid not null default gen_random_uuid(), "cpes_id" uuid not null, "car_number" varchar(100) not null, "external_id" varchar(100) null, "date_issued" date not null, "status" text check ("status" in ('OPEN', 'SUBMITTED', 'UNDER_VERIFICATION', 'VERIFIED', 'CLOSED')) not null default 'OPEN', "issued_by_id" uuid not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), constraint "corrective_action_requests_pkey" primary key ("id"));`,
    );
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'corrective_action_requests_car_number_unique'
          and conrelid = '"corrective_action_requests"'::regclass
      ) then
        alter table "corrective_action_requests" add constraint "corrective_action_requests_car_number_unique" unique ("car_number");
      end if;
    end $$;`);
    this.addSql(`do $$ begin
      if not exists (
        select 1 from pg_constraint
        where conname = 'corrective_action_requests_cpes_id_foreign'
          and conrelid = '"corrective_action_requests"'::regclass
      ) then
        alter table "corrective_action_requests" add constraint "corrective_action_requests_cpes_id_foreign" foreign key ("cpes_id") references "cpes_evaluations" ("id") on update cascade;
      end if;
    end $$;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "corrective_action_requests" cascade;`);
  }
}
