import { Migration } from '@mikro-orm/migrations';

/**
 * Access requests for pages. A request can now name a system module and some of its pages
 * (requested_pages) instead of a legacy module key and level; approval records the pages
 * actually granted (granted_pages).
 *
 * - requested_pages: text[] NOT NULL DEFAULT '{}', so existing (legacy) rows get [].
 * - granted_pages: text[] NULL; stays null on existing rows.
 * - requested_level: NOT NULL dropped, since page requests have no level. Existing rows keep
 *   their level.
 *
 * Idempotent (IF NOT EXISTS; dropping NOT NULL twice is harmless).
 */
export class Migration20261207010000_AccessRequestPages extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
      alter table "access_requests"
        add column if not exists "requested_pages" text[] not null default '{}',
        add column if not exists "granted_pages" text[] null;
    `);
    this.addSql(
      `alter table "access_requests" alter column "requested_level" drop not null;`,
    );
  }

  override async down(): Promise<void> {
    // Page requests have no level, so NOT NULL cannot come back while any exist. Refuse
    // instead of deleting or inventing data.
    this.addSql(`
      do $$
      begin
        if exists (select 1 from "access_requests" where "requested_level" is null) then
          raise exception 'access_requests has page requests without requested_level; delete or fix them before rolling back';
        end if;
      end $$;
    `);
    this.addSql(
      `alter table "access_requests" alter column "requested_level" set not null;`,
    );
    this.addSql(`
      alter table "access_requests"
        drop column if exists "granted_pages",
        drop column if exists "requested_pages";
    `);
  }
}
