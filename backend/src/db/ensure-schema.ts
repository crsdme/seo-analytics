import { sql } from 'drizzle-orm'
import { ALL_PERMISSIONS } from '@seo/shared'
import { db } from './client.js'

/**
 * Bootstrap schema on API start (CREATE IF NOT EXISTS + legacy ALTERs).
 * No separate migration runner — keep CREATE before any ALTER on that table.
 */
export async function ensureSchema() {
  await db.execute(sql`CREATE EXTENSION IF NOT EXISTS pgcrypto`)

  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE check_interval AS ENUM ('hourly', 'daily', 'weekly', 'manual');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `)

  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE link_status AS ENUM ('unknown', 'ok', 'missing', 'anchor_mismatch', 'error', 'checking');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `)

  await db.execute(sql`
    DO $$ BEGIN
      ALTER TYPE link_status ADD VALUE IF NOT EXISTS 'checking';
    EXCEPTION WHEN others THEN NULL;
    END $$
  `)

  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE gsc_index_status AS ENUM ('unknown', 'indexed', 'not_indexed', 'excluded', 'error');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `)

  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE serp_index_status AS ENUM ('checking', 'found', 'not_found', 'error', 'blocked');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS languages (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      name text NOT NULL,
      code text NOT NULL UNIQUE,
      priority integer DEFAULT 0 NOT NULL,
      main boolean DEFAULT false NOT NULL,
      active boolean DEFAULT true NOT NULL,
      created_at timestamptz DEFAULT now() NOT NULL,
      updated_at timestamptz DEFAULT now() NOT NULL
    )
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS user_roles (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      name text NOT NULL UNIQUE,
      permissions text[] DEFAULT '{}' NOT NULL,
      active boolean DEFAULT true NOT NULL,
      created_at timestamptz DEFAULT now() NOT NULL,
      updated_at timestamptz DEFAULT now() NOT NULL
    )
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS users (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      login text NOT NULL UNIQUE,
      password_hash text NOT NULL,
      name text NOT NULL,
      role_id uuid REFERENCES user_roles(id),
      active boolean DEFAULT true NOT NULL,
      created_at timestamptz DEFAULT now() NOT NULL,
      updated_at timestamptz DEFAULT now() NOT NULL
    )
  `)

  // legacy: add role_id / active if missing (old users table)
  await db.execute(sql`
    DO $$ BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'role_id'
      ) THEN
        ALTER TABLE users ADD COLUMN role_id uuid REFERENCES user_roles(id);
      END IF;
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'active'
      ) THEN
        ALTER TABLE users ADD COLUMN active boolean DEFAULT true NOT NULL;
      END IF;
    END $$
  `)

  // migrate permissions → roles, then drop permissions column
  const adminPermsSql = [...ALL_PERMISSIONS, 'other.admin'].map(p => `'${p}'`).join(',')
  await db.execute(sql`
    DO $$
    DECLARE
      admin_role_id uuid;
      matched_role_id uuid;
      rec RECORD;
    BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'permissions'
      ) THEN
        SELECT id INTO admin_role_id FROM user_roles WHERE name = 'Admin' LIMIT 1;
        IF admin_role_id IS NULL THEN
          INSERT INTO user_roles (name, permissions, active)
          VALUES ('Admin', ARRAY[${sql.raw(adminPermsSql)}]::text[], true)
          RETURNING id INTO admin_role_id;
        ELSE
          UPDATE user_roles
          SET permissions = ARRAY[${sql.raw(adminPermsSql)}]::text[],
              updated_at = now()
          WHERE id = admin_role_id;
        END IF;

        FOR rec IN SELECT id, permissions FROM users WHERE role_id IS NULL LOOP
          IF 'other.admin' = ANY(rec.permissions)
             OR array_length(rec.permissions, 1) IS NULL
             OR array_length(rec.permissions, 1) = 0 THEN
            UPDATE users SET role_id = admin_role_id WHERE id = rec.id;
          ELSE
            SELECT id INTO matched_role_id FROM user_roles
              WHERE permissions @> rec.permissions
                AND rec.permissions @> permissions
              LIMIT 1;
            IF matched_role_id IS NULL THEN
              INSERT INTO user_roles (name, permissions, active)
              VALUES ('Migrated ' || left(rec.id::text, 8), rec.permissions, true)
              RETURNING id INTO matched_role_id;
            END IF;
            UPDATE users SET role_id = matched_role_id WHERE id = rec.id;
          END IF;
        END LOOP;

        UPDATE users SET role_id = admin_role_id WHERE role_id IS NULL;
        ALTER TABLE users DROP COLUMN permissions;
      END IF;
    END $$
  `)

  // enforce role_id NOT NULL when every user has a role
  await db.execute(sql`
    DO $$ BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'role_id' AND is_nullable = 'YES'
      ) AND NOT EXISTS (
        SELECT 1 FROM users WHERE role_id IS NULL
      ) THEN
        ALTER TABLE users ALTER COLUMN role_id SET NOT NULL;
      END IF;
    EXCEPTION WHEN others THEN NULL;
    END $$
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS projects (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name text NOT NULL,
      domain text NOT NULL,
      gsc_property_uri text,
      created_at timestamptz DEFAULT now() NOT NULL,
      updated_at timestamptz DEFAULT now() NOT NULL
    )
  `)

  await db.execute(sql`
    DO $$ BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'projects' AND column_name = 'gsc_property_uri'
      ) THEN
        ALTER TABLE projects ADD COLUMN gsc_property_uri text;
      END IF;
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'projects' AND column_name = 'google_connection_id'
      ) THEN
        ALTER TABLE projects ADD COLUMN google_connection_id uuid;
      END IF;
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'projects' AND column_name = 'priority'
      ) THEN
        ALTER TABLE projects ADD COLUMN priority integer DEFAULT 0 NOT NULL;
      END IF;
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'projects' AND column_name = 'ga_property_id'
      ) THEN
        ALTER TABLE projects ADD COLUMN ga_property_id text;
      END IF;
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'projects' AND column_name = 'drive_folder_id'
      ) THEN
        ALTER TABLE projects ADD COLUMN drive_folder_id text;
      END IF;
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'projects' AND column_name = 'content_selector'
      ) THEN
        ALTER TABLE projects ADD COLUMN content_selector text;
      END IF;
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'projects' AND column_name = 'master_sheet_id'
      ) THEN
        ALTER TABLE projects ADD COLUMN master_sheet_id text;
      END IF;
    END $$
  `)

  await db.execute(sql`
    DO $$ BEGIN
      CREATE UNIQUE INDEX IF NOT EXISTS projects_owner_domain_unique
        ON projects (owner_id, domain);
    EXCEPTION WHEN others THEN NULL;
    END $$
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS link_categories (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      name text NOT NULL,
      color text DEFAULT '#64748b' NOT NULL,
      created_at timestamptz DEFAULT now() NOT NULL,
      updated_at timestamptz DEFAULT now() NOT NULL
    )
  `)

  // legacy: add color if table existed before the column was introduced
  await db.execute(sql`
    DO $$ BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'link_categories'
      ) AND NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'link_categories' AND column_name = 'color'
      ) THEN
        ALTER TABLE link_categories ADD COLUMN color text DEFAULT '#64748b' NOT NULL;
      END IF;
    END $$
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS links (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      category_id uuid REFERENCES link_categories(id) ON DELETE SET NULL,
      source_url text NOT NULL,
      target_url text NOT NULL,
      expected_anchor text,
      check_interval check_interval DEFAULT 'daily' NOT NULL,
      status link_status DEFAULT 'unknown' NOT NULL,
      last_checked_at timestamptz,
      next_check_at timestamptz,
      is_active boolean DEFAULT true NOT NULL,
      found_rel text[],
      is_dofollow boolean,
      meta_robots text,
      x_robots_tag text,
      is_indexable boolean,
      redirect_chain jsonb,
      gsc_index_status gsc_index_status,
      gsc_checked_at timestamptz,
      next_gsc_check_at timestamptz,
      serp_index_status serp_index_status,
      serp_index_checked_at timestamptz,
      gsc_clicks integer,
      gsc_impressions integer,
      gsc_ctr double precision,
      gsc_position double precision,
      gsc_perf_synced_at timestamptz,
      created_at timestamptz DEFAULT now() NOT NULL,
      updated_at timestamptz DEFAULT now() NOT NULL
    )
  `)

  await db.execute(sql`
    DO $$ BEGIN
      ALTER TABLE links ADD COLUMN IF NOT EXISTS found_rel text[];
      ALTER TABLE links ADD COLUMN IF NOT EXISTS is_dofollow boolean;
      ALTER TABLE links ADD COLUMN IF NOT EXISTS meta_robots text;
      ALTER TABLE links ADD COLUMN IF NOT EXISTS x_robots_tag text;
      ALTER TABLE links ADD COLUMN IF NOT EXISTS is_indexable boolean;
      ALTER TABLE links ADD COLUMN IF NOT EXISTS redirect_chain jsonb;
      ALTER TABLE links ADD COLUMN IF NOT EXISTS gsc_index_status gsc_index_status;
      ALTER TABLE links ADD COLUMN IF NOT EXISTS gsc_checked_at timestamptz;
      ALTER TABLE links ADD COLUMN IF NOT EXISTS next_gsc_check_at timestamptz;
      ALTER TABLE links ADD COLUMN IF NOT EXISTS serp_index_status serp_index_status;
      ALTER TABLE links ADD COLUMN IF NOT EXISTS serp_index_checked_at timestamptz;
      ALTER TABLE links ADD COLUMN IF NOT EXISTS gsc_clicks integer;
      ALTER TABLE links ADD COLUMN IF NOT EXISTS gsc_impressions integer;
      ALTER TABLE links ADD COLUMN IF NOT EXISTS gsc_ctr double precision;
      ALTER TABLE links ADD COLUMN IF NOT EXISTS gsc_position double precision;
      ALTER TABLE links ADD COLUMN IF NOT EXISTS gsc_perf_synced_at timestamptz;
    EXCEPTION WHEN others THEN NULL;
    END $$
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS link_checks (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      link_id uuid NOT NULL REFERENCES links(id) ON DELETE CASCADE,
      checked_at timestamptz DEFAULT now() NOT NULL,
      result link_status NOT NULL,
      http_status integer,
      found_href text,
      found_anchor text,
      error_message text,
      duration_ms integer,
      found_rel text[],
      is_dofollow boolean,
      meta_robots text,
      x_robots_tag text,
      is_indexable boolean,
      redirect_chain jsonb
    )
  `)

  await db.execute(sql`
    DO $$ BEGIN
      ALTER TABLE link_checks ADD COLUMN IF NOT EXISTS found_rel text[];
      ALTER TABLE link_checks ADD COLUMN IF NOT EXISTS is_dofollow boolean;
      ALTER TABLE link_checks ADD COLUMN IF NOT EXISTS meta_robots text;
      ALTER TABLE link_checks ADD COLUMN IF NOT EXISTS x_robots_tag text;
      ALTER TABLE link_checks ADD COLUMN IF NOT EXISTS is_indexable boolean;
      ALTER TABLE link_checks ADD COLUMN IF NOT EXISTS redirect_chain jsonb;
    EXCEPTION WHEN others THEN NULL;
    END $$
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS gsc_url_inspections (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      link_id uuid NOT NULL REFERENCES links(id) ON DELETE CASCADE,
      inspected_at timestamptz DEFAULT now() NOT NULL,
      verdict gsc_index_status NOT NULL,
      coverage_state text,
      crawled_as text,
      indexing_state text,
      page_fetch_state text,
      error_message text,
      raw jsonb
    )
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS link_serp_inspections (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      link_id uuid NOT NULL REFERENCES links(id) ON DELETE CASCADE,
      inspected_at timestamptz DEFAULT now() NOT NULL,
      verdict text NOT NULL,
      http_status integer,
      error_message text,
      duration_ms integer,
      provider text,
      raw_snippet text
    )
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS google_connections (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      email text,
      access_token_enc text NOT NULL,
      refresh_token_enc text NOT NULL,
      scopes text[] DEFAULT '{}' NOT NULL,
      expiry_date timestamptz,
      created_at timestamptz DEFAULT now() NOT NULL,
      updated_at timestamptz DEFAULT now() NOT NULL
    )
  `)

  // migrate from single-connection unique(user_id) → multi-account unique(user_id, email)
  await db.execute(sql`
    DO $$ BEGIN
      ALTER TABLE google_connections DROP CONSTRAINT IF EXISTS google_connections_user_id_key;
      ALTER TABLE google_connections DROP CONSTRAINT IF EXISTS google_connections_user_id_unique;
    EXCEPTION WHEN others THEN NULL;
    END $$
  `)
  await db.execute(sql`
    DO $$ BEGIN
      CREATE UNIQUE INDEX IF NOT EXISTS google_connections_user_email_unique
        ON google_connections (user_id, email);
    EXCEPTION WHEN others THEN NULL;
    END $$
  `)

  await db.execute(sql`
    DO $$ BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'projects_google_connection_id_fkey'
      ) THEN
        ALTER TABLE projects
          ADD CONSTRAINT projects_google_connection_id_fkey
          FOREIGN KEY (google_connection_id) REFERENCES google_connections(id) ON DELETE SET NULL;
      END IF;
    EXCEPTION WHEN others THEN NULL;
    END $$
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS gsc_quota_counters (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      property_uri text NOT NULL,
      day text NOT NULL,
      used integer DEFAULT 0 NOT NULL,
      UNIQUE (property_uri, day)
    )
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS gsc_page_metrics (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      project_id uuid REFERENCES projects(id) ON DELETE CASCADE,
      link_id uuid REFERENCES links(id) ON DELETE SET NULL,
      page_url text,
      period text DEFAULT '28d' NOT NULL,
      period_start text NOT NULL,
      period_end text NOT NULL,
      clicks integer DEFAULT 0 NOT NULL,
      impressions integer DEFAULT 0 NOT NULL,
      ctr double precision DEFAULT 0 NOT NULL,
      position double precision DEFAULT 0 NOT NULL,
      synced_at timestamptz DEFAULT now() NOT NULL
    )
  `)

  await db.execute(sql`
    DO $$ BEGIN
      ALTER TABLE gsc_page_metrics ADD COLUMN IF NOT EXISTS project_id uuid REFERENCES projects(id) ON DELETE CASCADE;
      ALTER TABLE gsc_page_metrics ADD COLUMN IF NOT EXISTS page_url text;
      ALTER TABLE gsc_page_metrics ADD COLUMN IF NOT EXISTS period text DEFAULT '28d' NOT NULL;
      ALTER TABLE gsc_page_metrics ALTER COLUMN link_id DROP NOT NULL;
    EXCEPTION WHEN others THEN NULL;
    END $$
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS gsc_property_daily (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      date text NOT NULL,
      clicks integer DEFAULT 0 NOT NULL,
      impressions integer DEFAULT 0 NOT NULL,
      ctr double precision DEFAULT 0 NOT NULL,
      position double precision DEFAULT 0 NOT NULL,
      UNIQUE (project_id, date)
    )
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS ga_property_daily (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      date text NOT NULL,
      sessions integer DEFAULT 0 NOT NULL,
      total_users integer DEFAULT 0 NOT NULL,
      engaged_sessions integer DEFAULT 0 NOT NULL,
      engagement_rate double precision DEFAULT 0 NOT NULL,
      UNIQUE (project_id, date)
    )
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS ga_page_metrics (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      page_path text NOT NULL,
      period text DEFAULT '28d' NOT NULL,
      period_start text NOT NULL,
      period_end text NOT NULL,
      sessions integer DEFAULT 0 NOT NULL,
      total_users integer DEFAULT 0 NOT NULL,
      engaged_sessions integer DEFAULT 0 NOT NULL,
      engagement_rate double precision DEFAULT 0 NOT NULL,
      synced_at timestamptz DEFAULT now() NOT NULL
    )
  `)

  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS ga_page_metrics_project_period_idx
      ON ga_page_metrics (project_id, period)
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      resource_type text NOT NULL,
      resource_id uuid NOT NULL,
      action text NOT NULL,
      changes jsonb DEFAULT '[]'::jsonb NOT NULL,
      created_by uuid REFERENCES users(id) ON DELETE SET NULL,
      created_at timestamptz DEFAULT now() NOT NULL,
      updated_at timestamptz DEFAULT now() NOT NULL
    )
  `)

  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS audit_logs_resource_idx
      ON audit_logs (resource_type, resource_id, created_at DESC)
  `)
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS audit_logs_created_at_idx
      ON audit_logs (created_at DESC)
  `)

  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE link_discover_job_status AS ENUM ('pending', 'running', 'done');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `)
  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE link_discover_item_status AS ENUM ('pending', 'running', 'done', 'error');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS link_discover_jobs (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status link_discover_job_status DEFAULT 'pending' NOT NULL,
      total_count integer DEFAULT 0 NOT NULL,
      done_count integer DEFAULT 0 NOT NULL,
      created_at timestamptz DEFAULT now() NOT NULL,
      updated_at timestamptz DEFAULT now() NOT NULL
    )
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS link_discover_items (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      job_id uuid NOT NULL REFERENCES link_discover_jobs(id) ON DELETE CASCADE,
      source_url text NOT NULL,
      position integer DEFAULT 0 NOT NULL,
      status link_discover_item_status DEFAULT 'pending' NOT NULL,
      http_status integer,
      error_message text,
      duration_ms integer,
      matches jsonb DEFAULT '[]'::jsonb NOT NULL,
      created_at timestamptz DEFAULT now() NOT NULL,
      updated_at timestamptz DEFAULT now() NOT NULL
    )
  `)

  await db.execute(sql`
    ALTER TABLE link_discover_items ADD COLUMN IF NOT EXISTS position integer DEFAULT 0 NOT NULL
  `)

  await db.execute(sql`DROP INDEX IF EXISTS link_discover_items_job_idx`)
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS link_discover_items_job_idx
      ON link_discover_items (job_id, position)
  `)

  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE index_check_job_status AS ENUM ('pending', 'running', 'paused', 'done');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `)
  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE index_check_item_status AS ENUM ('pending', 'running', 'done', 'error');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `)
  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE index_check_verdict AS ENUM ('found', 'not_found', 'error', 'blocked');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS index_check_jobs (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status index_check_job_status DEFAULT 'pending' NOT NULL,
      provider text DEFAULT 'serp-html' NOT NULL,
      total_count integer DEFAULT 0 NOT NULL,
      done_count integer DEFAULT 0 NOT NULL,
      created_at timestamptz DEFAULT now() NOT NULL,
      updated_at timestamptz DEFAULT now() NOT NULL
    )
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS index_check_items (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      job_id uuid NOT NULL REFERENCES index_check_jobs(id) ON DELETE CASCADE,
      url text NOT NULL,
      position integer DEFAULT 0 NOT NULL,
      status index_check_item_status DEFAULT 'pending' NOT NULL,
      verdict index_check_verdict,
      http_status integer,
      error_message text,
      duration_ms integer,
      provider text,
      raw_snippet text,
      created_at timestamptz DEFAULT now() NOT NULL,
      updated_at timestamptz DEFAULT now() NOT NULL
    )
  `)

  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS index_check_items_job_idx
      ON index_check_items (job_id, position)
  `)

  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE site_page_source AS ENUM ('sitemap', 'manual');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `)
  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE sitemap_import_job_status AS ENUM ('pending', 'running', 'done', 'error');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `)

  // Rename legacy site_page_segments → page_groups (before create)
  await db.execute(sql`
    DO $$ BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'site_page_segments'
      ) AND NOT EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'page_groups'
      ) THEN
        ALTER TABLE site_page_segments RENAME TO page_groups;
      END IF;
    END $$
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS page_groups (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      name text NOT NULL,
      color text DEFAULT '#64748b' NOT NULL,
      created_at timestamptz DEFAULT now() NOT NULL,
      updated_at timestamptz DEFAULT now() NOT NULL
    )
  `)
  await db.execute(sql`
    ALTER TABLE page_groups ADD COLUMN IF NOT EXISTS color text DEFAULT '#64748b' NOT NULL
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS site_pages (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      url text NOT NULL,
      path text NOT NULL,
      source site_page_source DEFAULT 'manual' NOT NULL,
      archived_at timestamptz,
      last_audited_at timestamptz,
      created_at timestamptz DEFAULT now() NOT NULL,
      updated_at timestamptz DEFAULT now() NOT NULL,
      CONSTRAINT site_pages_project_path_unique UNIQUE (project_id, path)
    )
  `)

  // Stage 14 refinement: multi-group instead of single segment + isPrimary
  await db.execute(sql`
    ALTER TABLE site_pages DROP COLUMN IF EXISTS segment_id
  `)
  await db.execute(sql`
    ALTER TABLE site_pages DROP COLUMN IF EXISTS is_primary
  `)
  await db.execute(sql`
    ALTER TABLE site_pages ADD COLUMN IF NOT EXISTS archived_at timestamptz
  `)
  await db.execute(sql`
    ALTER TABLE site_pages ADD COLUMN IF NOT EXISTS text_brief jsonb
  `)
  await db.execute(sql`
    ALTER TABLE site_pages ADD COLUMN IF NOT EXISTS text_draft text
  `)
  await db.execute(sql`
    ALTER TABLE site_pages ADD COLUMN IF NOT EXISTS text_draft_updated_at timestamptz
  `)

  // Rename legacy site_page_segment_links → page_group_links
  await db.execute(sql`
    DO $$ BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'site_page_segment_links'
      ) AND NOT EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'page_group_links'
      ) THEN
        ALTER TABLE site_page_segment_links RENAME TO page_group_links;
        ALTER TABLE page_group_links RENAME COLUMN segment_id TO group_id;
        ALTER TABLE page_group_links
          RENAME CONSTRAINT site_page_segment_links_unique TO page_group_links_unique;
      END IF;
    EXCEPTION WHEN others THEN NULL;
    END $$
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS page_group_links (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      site_page_id uuid NOT NULL REFERENCES site_pages(id) ON DELETE CASCADE,
      group_id uuid NOT NULL REFERENCES page_groups(id) ON DELETE CASCADE,
      created_at timestamptz DEFAULT now() NOT NULL,
      CONSTRAINT page_group_links_unique UNIQUE (site_page_id, group_id)
    )
  `)

  await db.execute(sql`
    DO $$ BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'page_group_links' AND column_name = 'segment_id'
      ) AND NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'page_group_links' AND column_name = 'group_id'
      ) THEN
        ALTER TABLE page_group_links RENAME COLUMN segment_id TO group_id;
      END IF;
    EXCEPTION WHEN others THEN NULL;
    END $$
  `)

  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS page_group_links_page_idx
      ON page_group_links (site_page_id)
  `)
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS page_group_links_group_idx
      ON page_group_links (group_id)
  `)

  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS site_pages_project_idx
      ON site_pages (project_id, last_audited_at DESC NULLS LAST)
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS keyword_segments (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      name text NOT NULL,
      color text DEFAULT '#64748b' NOT NULL,
      created_at timestamptz DEFAULT now() NOT NULL,
      updated_at timestamptz DEFAULT now() NOT NULL,
      CONSTRAINT keyword_segments_project_name_unique UNIQUE (project_id, name)
    )
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS keywords (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      phrase text NOT NULL,
      locale text,
      frequency integer,
      priority integer DEFAULT 0 NOT NULL,
      created_at timestamptz DEFAULT now() NOT NULL,
      updated_at timestamptz DEFAULT now() NOT NULL,
      CONSTRAINT keywords_project_phrase_unique UNIQUE (project_id, phrase)
    )
  `)

  // Legacy single segment_id (pre multi-segment) — keep temporarily for migration.
  await db.execute(sql`
    DO $$ BEGIN
      ALTER TABLE keywords ADD COLUMN IF NOT EXISTS segment_id uuid REFERENCES keyword_segments(id) ON DELETE SET NULL;
    EXCEPTION WHEN others THEN NULL;
    END $$
  `)

  // Migrate free-text cluster → keyword_segments + segment_id
  await db.execute(sql`
    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'keywords' AND column_name = 'cluster'
      ) THEN
        INSERT INTO keyword_segments (project_id, name)
        SELECT DISTINCT project_id, trim(cluster)
        FROM keywords
        WHERE cluster IS NOT NULL AND trim(cluster) <> ''
        ON CONFLICT (project_id, name) DO NOTHING;

        UPDATE keywords k
        SET segment_id = ks.id
        FROM keyword_segments ks
        WHERE k.segment_id IS NULL
          AND k.cluster IS NOT NULL
          AND trim(k.cluster) <> ''
          AND ks.project_id = k.project_id
          AND ks.name = trim(k.cluster);

        ALTER TABLE keywords DROP COLUMN IF EXISTS cluster;
      END IF;
    END $$
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS keyword_segment_links (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      keyword_id uuid NOT NULL REFERENCES keywords(id) ON DELETE CASCADE,
      segment_id uuid NOT NULL REFERENCES keyword_segments(id) ON DELETE CASCADE,
      created_at timestamptz DEFAULT now() NOT NULL,
      CONSTRAINT keyword_segment_links_unique UNIQUE (keyword_id, segment_id)
    )
  `)

  // Migrate legacy keywords.segment_id → keyword_segment_links, then drop column
  await db.execute(sql`
    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'keywords' AND column_name = 'segment_id'
      ) THEN
        INSERT INTO keyword_segment_links (keyword_id, segment_id)
        SELECT id, segment_id
        FROM keywords
        WHERE segment_id IS NOT NULL
        ON CONFLICT (keyword_id, segment_id) DO NOTHING;

        ALTER TABLE keywords DROP COLUMN IF EXISTS segment_id;
      END IF;
    END $$
  `)

  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS keywords_project_idx
      ON keywords (project_id, priority DESC, phrase)
  `)
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS keyword_segment_links_keyword_idx
      ON keyword_segment_links (keyword_id)
  `)
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS keyword_segment_links_segment_idx
      ON keyword_segment_links (segment_id)
  `)

  // Stage 14 legacy table may still have text `keyword` column — create shell then migrate.
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS site_page_keywords (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      site_page_id uuid NOT NULL REFERENCES site_pages(id) ON DELETE CASCADE,
      sort_order integer DEFAULT 0 NOT NULL,
      created_at timestamptz DEFAULT now() NOT NULL,
      updated_at timestamptz DEFAULT now() NOT NULL
    )
  `)

  await db.execute(sql`
    DO $$ BEGIN
      ALTER TABLE site_page_keywords ADD COLUMN IF NOT EXISTS keyword_id uuid;
    EXCEPTION WHEN others THEN NULL;
    END $$
  `)

  // Migrate Stage 14 inline phrases → catalog + keyword_id attach
  await db.execute(sql`
    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'site_page_keywords' AND column_name = 'keyword'
      ) THEN
        INSERT INTO keywords (project_id, phrase, locale)
        SELECT DISTINCT ON (sp.project_id, lower(spk.keyword))
          sp.project_id,
          trim(spk.keyword),
          spk.locale
        FROM site_page_keywords spk
        INNER JOIN site_pages sp ON sp.id = spk.site_page_id
        WHERE spk.keyword_id IS NULL
          AND trim(spk.keyword) <> ''
        ORDER BY sp.project_id, lower(spk.keyword), spk.created_at
        ON CONFLICT (project_id, phrase) DO NOTHING;

        UPDATE site_page_keywords spk
        SET keyword_id = k.id
        FROM site_pages sp, keywords k
        WHERE spk.site_page_id = sp.id
          AND spk.keyword_id IS NULL
          AND k.project_id = sp.project_id
          AND lower(k.phrase) = lower(trim(spk.keyword));

        DELETE FROM site_page_keywords WHERE keyword_id IS NULL;

        ALTER TABLE site_page_keywords DROP COLUMN IF EXISTS keyword;
        ALTER TABLE site_page_keywords DROP COLUMN IF EXISTS locale;
      END IF;
    END $$
  `)

  await db.execute(sql`
    DO $$ BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'site_page_keywords' AND column_name = 'keyword_id'
      ) THEN
        ALTER TABLE site_page_keywords
          ALTER COLUMN keyword_id SET NOT NULL;
      END IF;
    EXCEPTION WHEN others THEN NULL;
    END $$
  `)

  await db.execute(sql`
    DO $$ BEGIN
      ALTER TABLE site_page_keywords
        DROP CONSTRAINT IF EXISTS site_page_keywords_keyword_id_fkey;
      ALTER TABLE site_page_keywords
        ADD CONSTRAINT site_page_keywords_keyword_id_fkey
        FOREIGN KEY (keyword_id) REFERENCES keywords(id) ON DELETE CASCADE;
    EXCEPTION WHEN others THEN NULL;
    END $$
  `)

  await db.execute(sql`
    DO $$ BEGIN
      ALTER TABLE site_page_keywords
        DROP CONSTRAINT IF EXISTS site_page_keywords_unique;
      ALTER TABLE site_page_keywords
        ADD CONSTRAINT site_page_keywords_unique UNIQUE (site_page_id, keyword_id);
    EXCEPTION WHEN others THEN NULL;
    END $$
  `)

  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS site_page_keywords_page_idx
      ON site_page_keywords (site_page_id, sort_order)
  `)
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS site_page_keywords_keyword_idx
      ON site_page_keywords (keyword_id)
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS site_page_snapshots (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      site_page_id uuid NOT NULL REFERENCES site_pages(id) ON DELETE CASCADE,
      fetched_at timestamptz DEFAULT now() NOT NULL,
      http_status integer,
      title text,
      meta_description text,
      h1 text,
      canonical text,
      canonical_match boolean,
      meta_robots text,
      x_robots_tag text,
      hreflang jsonb,
      images_summary jsonb,
      images jsonb,
      links_summary jsonb,
      links jsonb,
      headings_summary jsonb,
      headings jsonb,
      text_hash text,
      text_excerpt text,
      error_message text
    )
  `)

  await db.execute(sql`
    ALTER TABLE site_page_snapshots ADD COLUMN IF NOT EXISTS canonical_match boolean
  `)
  await db.execute(sql`
    ALTER TABLE site_page_snapshots ADD COLUMN IF NOT EXISTS x_robots_tag text
  `)
  await db.execute(sql`
    ALTER TABLE site_page_snapshots ADD COLUMN IF NOT EXISTS hreflang jsonb
  `)
  await db.execute(sql`
    ALTER TABLE site_page_snapshots ADD COLUMN IF NOT EXISTS images_summary jsonb
  `)
  await db.execute(sql`
    ALTER TABLE site_page_snapshots ADD COLUMN IF NOT EXISTS images jsonb
  `)
  await db.execute(sql`
    ALTER TABLE site_page_snapshots ADD COLUMN IF NOT EXISTS links_summary jsonb
  `)
  await db.execute(sql`
    ALTER TABLE site_page_snapshots ADD COLUMN IF NOT EXISTS links jsonb
  `)
  await db.execute(sql`
    ALTER TABLE site_page_snapshots ADD COLUMN IF NOT EXISTS headings_summary jsonb
  `)
  await db.execute(sql`
    ALTER TABLE site_page_snapshots ADD COLUMN IF NOT EXISTS headings jsonb
  `)

  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS site_page_snapshots_page_idx
      ON site_page_snapshots (site_page_id, fetched_at DESC)
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS sitemap_import_jobs (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status sitemap_import_job_status DEFAULT 'pending' NOT NULL,
      sitemap_url text,
      total_count integer DEFAULT 0 NOT NULL,
      done_count integer DEFAULT 0 NOT NULL,
      imported_count integer DEFAULT 0 NOT NULL,
      error_message text,
      created_at timestamptz DEFAULT now() NOT NULL,
      updated_at timestamptz DEFAULT now() NOT NULL
    )
  `)

  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS sitemap_import_jobs_project_idx
      ON sitemap_import_jobs (project_id, created_at DESC)
  `)

  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE drive_attachment_role AS ENUM (
        'text_source', 'meta_source', 'tz', 'audit', 'links_sheet', 'keywords_sheet', 'texts_sheet', 'other'
      );
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `)

  await db.execute(sql`
    DO $$ BEGIN
      ALTER TYPE drive_attachment_role ADD VALUE IF NOT EXISTS 'keywords_sheet';
    EXCEPTION WHEN others THEN NULL;
    END $$
  `)

  await db.execute(sql`
    DO $$ BEGIN
      ALTER TYPE drive_attachment_role ADD VALUE IF NOT EXISTS 'texts_sheet';
    EXCEPTION WHEN others THEN NULL;
    END $$
  `)

  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE drive_attachment_entity_type AS ENUM (
        'site-page', 'keyword', 'link', 'project'
      );
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS drive_attachments (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      drive_file_id text NOT NULL,
      mime_type text NOT NULL,
      name text NOT NULL,
      url text,
      role drive_attachment_role DEFAULT 'other' NOT NULL,
      entity_type drive_attachment_entity_type,
      entity_id uuid,
      created_at timestamptz DEFAULT now() NOT NULL,
      updated_at timestamptz DEFAULT now() NOT NULL
    )
  `)

  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS drive_attachments_project_idx
      ON drive_attachments (project_id, created_at DESC)
  `)

  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS drive_attachments_entity_idx
      ON drive_attachments (project_id, entity_type, entity_id)
  `)

  // Null-safe uniqueness (PG15+): same file+role+entity (incl. null entity) once.
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS drive_attachments_unique
      ON drive_attachments (project_id, drive_file_id, role, entity_type, entity_id)
      NULLS NOT DISTINCT
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS site_page_references (
      site_page_id uuid PRIMARY KEY REFERENCES site_pages(id) ON DELETE CASCADE,
      expected_title text,
      expected_meta_description text,
      expected_h1 text,
      reference_text_hash text,
      reference_text_excerpt text,
      meta_synced_at timestamptz,
      text_synced_at timestamptz,
      meta_error text,
      text_error text,
      updated_at timestamptz DEFAULT now() NOT NULL
    )
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS project_members (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at timestamptz DEFAULT now() NOT NULL,
      updated_at timestamptz DEFAULT now() NOT NULL,
      CONSTRAINT project_members_project_user_unique UNIQUE (project_id, user_id)
    )
  `)

  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS project_members_user_idx ON project_members (user_id)
  `)

  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS project_members_project_idx ON project_members (project_id)
  `)

  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE notification_type AS ENUM (
        'link.missing',
        'link.anchor_mismatch',
        'link.error',
        'page.reference_mismatch',
        'goal.at_risk',
        'goal.achieved'
      );
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `)

  await db.execute(sql`
    DO $$ BEGIN
      ALTER TYPE notification_type ADD VALUE IF NOT EXISTS 'goal.at_risk';
    EXCEPTION WHEN others THEN NULL;
    END $$
  `)

  await db.execute(sql`
    DO $$ BEGIN
      ALTER TYPE notification_type ADD VALUE IF NOT EXISTS 'goal.achieved';
    EXCEPTION WHEN others THEN NULL;
    END $$
  `)

  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE notification_entity_type AS ENUM ('link', 'site-page', 'goal');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `)

  await db.execute(sql`
    DO $$ BEGIN
      ALTER TYPE notification_entity_type ADD VALUE IF NOT EXISTS 'goal';
    EXCEPTION WHEN others THEN NULL;
    END $$
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS notifications (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type notification_type NOT NULL,
      project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      entity_type notification_entity_type NOT NULL,
      entity_id uuid NOT NULL,
      title text NOT NULL,
      body text,
      href text NOT NULL,
      read_at timestamptz,
      created_at timestamptz DEFAULT now() NOT NULL
    )
  `)

  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS notifications_user_created_idx
      ON notifications (user_id, created_at DESC)
  `)

  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS notifications_user_unread_idx
      ON notifications (user_id, read_at)
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS notification_preferences (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type notification_type NOT NULL,
      enabled boolean DEFAULT true NOT NULL,
      created_at timestamptz DEFAULT now() NOT NULL,
      updated_at timestamptz DEFAULT now() NOT NULL,
      CONSTRAINT notification_preferences_user_type_unique UNIQUE (user_id, type)
    )
  `)

  // legacy column rename if old email-based schema exists
  await db.execute(sql`
    DO $$ BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'email'
      ) AND NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'login'
      ) THEN
        ALTER TABLE users RENAME COLUMN email TO login;
        ALTER TABLE users RENAME CONSTRAINT users_email_unique TO users_login_unique;
      END IF;
    EXCEPTION WHEN others THEN NULL;
    END $$
  `)

  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE text_document_status AS ENUM (
        'draft', 'tz_ready', 'in_progress', 'review', 'done'
      );
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS text_documents (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      site_page_id uuid REFERENCES site_pages(id) ON DELETE SET NULL,
      title text NOT NULL DEFAULT 'Untitled',
      status text_document_status NOT NULL DEFAULT 'draft',
      brief jsonb NOT NULL DEFAULT '{}'::jsonb,
      tz_markdown text NOT NULL DEFAULT '',
      body_markdown text NOT NULL DEFAULT '',
      meta_title text NOT NULL DEFAULT '',
      meta_description text NOT NULL DEFAULT '',
      slug text NOT NULL DEFAULT '',
      editor_prefs jsonb NOT NULL DEFAULT '{"width":"comfortable","fontSize":17,"lineHeight":1.8}'::jsonb,
      sources jsonb NOT NULL DEFAULT '[]'::jsonb,
      drive_file_id text,
      drive_url text,
      created_at timestamptz DEFAULT now() NOT NULL,
      updated_at timestamptz DEFAULT now() NOT NULL
    )
  `)

  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS text_documents_project_idx
      ON text_documents (project_id, updated_at DESC)
  `)

  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS text_documents_site_page_unique
      ON text_documents (site_page_id)
      WHERE site_page_id IS NOT NULL
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS text_document_revisions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      document_id uuid NOT NULL REFERENCES text_documents(id) ON DELETE CASCADE,
      title text NOT NULL,
      status text_document_status NOT NULL,
      tz_markdown text NOT NULL DEFAULT '',
      body_markdown text NOT NULL DEFAULT '',
      meta_title text NOT NULL DEFAULT '',
      meta_description text NOT NULL DEFAULT '',
      slug text NOT NULL DEFAULT '',
      created_by uuid REFERENCES users(id) ON DELETE SET NULL,
      created_at timestamptz DEFAULT now() NOT NULL
    )
  `)

  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS text_document_revisions_doc_idx
      ON text_document_revisions (document_id, created_at DESC)
  `)

  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE goal_kind AS ENUM ('checkpoint', 'monthly');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `)

  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE goal_metric AS ENUM (
        'gsc_clicks',
        'ga_sessions',
        'links_live',
        'links_purchase',
        'texts_publish',
        'page_clicks',
        'page_position',
        'page_sessions'
      );
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `)

  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE goal_scope_type AS ENUM ('project', 'site_page');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS goals (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      created_by uuid REFERENCES users(id) ON DELETE SET NULL,
      kind goal_kind NOT NULL,
      metric goal_metric NOT NULL,
      scope_type goal_scope_type NOT NULL DEFAULT 'project',
      scope_id uuid,
      target_value double precision NOT NULL,
      baseline_value double precision,
      period_start timestamptz,
      period_end timestamptz,
      title text,
      achieved_at timestamptz,
      created_at timestamptz DEFAULT now() NOT NULL,
      updated_at timestamptz DEFAULT now() NOT NULL
    )
  `)

  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS goals_project_idx
      ON goals (project_id, kind, created_at DESC)
  `)

  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS goals_scope_idx
      ON goals (scope_type, scope_id)
  `)

  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE report_status AS ENUM ('syncing', 'ready', 'failed');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `)

  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE report_period AS ENUM ('7d', '28d');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `)

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS reports (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      created_by uuid REFERENCES users(id) ON DELETE SET NULL,
      period report_period NOT NULL DEFAULT '28d',
      period_start text NOT NULL,
      period_end text NOT NULL,
      status report_status NOT NULL DEFAULT 'syncing',
      title text,
      sync_error text,
      snapshot jsonb,
      drive_file_id text,
      drive_url text,
      ready_at timestamptz,
      created_at timestamptz DEFAULT now() NOT NULL,
      updated_at timestamptz DEFAULT now() NOT NULL
    )
  `)

  await db.execute(sql`
    DO $$ BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'reports' AND column_name = 'drive_file_id'
      ) THEN
        ALTER TABLE reports ADD COLUMN drive_file_id text;
        ALTER TABLE reports ADD COLUMN drive_url text;
      END IF;
    END $$
  `)

  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS reports_project_idx
      ON reports (project_id, created_at DESC)
  `)
}
