import type { LinkDiscoverMatch, RedirectHop } from '@seo/shared'
import { drizzle } from 'drizzle-orm/node-postgres'
import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core'
import pg from 'pg'
import { env } from '../config/env.js'

export const checkIntervalEnum = pgEnum('check_interval', [
  'hourly',
  'daily',
  'weekly',
  'manual',
])

export const linkStatusEnum = pgEnum('link_status', [
  'unknown',
  'ok',
  'missing',
  'anchor_mismatch',
  'error',
  'checking',
])

export const gscIndexStatusEnum = pgEnum('gsc_index_status', [
  'unknown',
  'indexed',
  'not_indexed',
  'excluded',
  'error',
])

export const serpIndexStatusEnum = pgEnum('serp_index_status', [
  'checking',
  'found',
  'not_found',
  'error',
  'blocked',
])

export const projects = pgTable('projects', {
  id: uuid('id').primaryKey().defaultRandom(),
  ownerId: uuid('owner_id').notNull(),
  name: text('name').notNull(),
  domain: text('domain').notNull(),
  gscPropertyUri: text('gsc_property_uri'),
  gaPropertyId: text('ga_property_id'),
  driveFolderId: text('drive_folder_id'),
  contentSelector: text('content_selector'),
  masterSheetId: text('master_sheet_id'),
  googleConnectionId: uuid('google_connection_id'),
})

export const projectMembers = pgTable('project_members', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull(),
  userId: uuid('user_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  unique('project_members_project_user_unique').on(table.projectId, table.userId),
])

export const notificationTypeEnum = pgEnum('notification_type', [
  'link.missing',
  'link.anchor_mismatch',
  'link.error',
  'page.reference_mismatch',
  'goal.at_risk',
  'goal.achieved',
])

export const notificationEntityTypeEnum = pgEnum('notification_entity_type', [
  'link',
  'site-page',
  'goal',
])

export const goalKindEnum = pgEnum('goal_kind', ['checkpoint', 'monthly'])

export const goalMetricEnum = pgEnum('goal_metric', [
  'gsc_clicks',
  'ga_sessions',
  'links_live',
  'links_purchase',
  'texts_publish',
  'page_clicks',
  'page_position',
  'page_sessions',
])

export const goalScopeTypeEnum = pgEnum('goal_scope_type', ['project', 'site_page'])

export const goals = pgTable('goals', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull(),
  createdBy: uuid('created_by'),
  kind: goalKindEnum('kind').notNull(),
  metric: goalMetricEnum('metric').notNull(),
  scopeType: goalScopeTypeEnum('scope_type').notNull().default('project'),
  scopeId: uuid('scope_id'),
  targetValue: doublePrecision('target_value').notNull(),
  baselineValue: doublePrecision('baseline_value'),
  periodStart: timestamp('period_start', { withTimezone: true }),
  periodEnd: timestamp('period_end', { withTimezone: true }),
  title: text('title'),
  achievedAt: timestamp('achieved_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const notifications = pgTable('notifications', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull(),
  type: notificationTypeEnum('type').notNull(),
  projectId: uuid('project_id').notNull(),
  entityType: notificationEntityTypeEnum('entity_type').notNull(),
  entityId: uuid('entity_id').notNull(),
  title: text('title').notNull(),
  body: text('body'),
  href: text('href').notNull(),
  readAt: timestamp('read_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const notificationPreferences = pgTable('notification_preferences', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull(),
  type: notificationTypeEnum('type').notNull(),
  enabled: boolean('enabled').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  unique('notification_preferences_user_type_unique').on(table.userId, table.type),
])

export const linkDiscoverJobStatusEnum = pgEnum('link_discover_job_status', [
  'pending',
  'running',
  'done',
])

export const linkDiscoverItemStatusEnum = pgEnum('link_discover_item_status', [
  'pending',
  'running',
  'done',
  'error',
])

export const linkDiscoverJobs = pgTable('link_discover_jobs', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull(),
  status: linkDiscoverJobStatusEnum('status').notNull().default('pending'),
  totalCount: integer('total_count').notNull().default(0),
  doneCount: integer('done_count').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const linkDiscoverItems = pgTable('link_discover_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  jobId: uuid('job_id').notNull(),
  sourceUrl: text('source_url').notNull(),
  position: integer('position').notNull().default(0),
  status: linkDiscoverItemStatusEnum('status').notNull().default('pending'),
  httpStatus: integer('http_status'),
  errorMessage: text('error_message'),
  durationMs: integer('duration_ms'),
  matches: jsonb('matches').$type<LinkDiscoverMatch[]>().notNull().default([]),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const indexCheckJobStatusEnum = pgEnum('index_check_job_status', [
  'pending',
  'running',
  'paused',
  'done',
])

export const indexCheckItemStatusEnum = pgEnum('index_check_item_status', [
  'pending',
  'running',
  'done',
  'error',
])

export const indexCheckVerdictEnum = pgEnum('index_check_verdict', [
  'found',
  'not_found',
  'error',
  'blocked',
])

export const indexCheckJobs = pgTable('index_check_jobs', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull(),
  status: indexCheckJobStatusEnum('status').notNull().default('pending'),
  provider: text('provider').notNull().default('serp-html'),
  totalCount: integer('total_count').notNull().default(0),
  doneCount: integer('done_count').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const indexCheckItems = pgTable('index_check_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  jobId: uuid('job_id').notNull(),
  url: text('url').notNull(),
  position: integer('position').notNull().default(0),
  status: indexCheckItemStatusEnum('status').notNull().default('pending'),
  verdict: indexCheckVerdictEnum('verdict'),
  httpStatus: integer('http_status'),
  errorMessage: text('error_message'),
  durationMs: integer('duration_ms'),
  provider: text('provider'),
  rawSnippet: text('raw_snippet'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const links = pgTable('links', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull(),
  categoryId: uuid('category_id'),
  sourceUrl: text('source_url').notNull(),
  targetUrl: text('target_url').notNull(),
  expectedAnchor: text('expected_anchor'),
  checkInterval: checkIntervalEnum('check_interval').notNull().default('daily'),
  status: linkStatusEnum('status').notNull().default('unknown'),
  lastCheckedAt: timestamp('last_checked_at', { withTimezone: true }),
  nextCheckAt: timestamp('next_check_at', { withTimezone: true }),
  isActive: boolean('is_active').notNull().default(true),
  foundRel: text('found_rel').array(),
  isDofollow: boolean('is_dofollow'),
  metaRobots: text('meta_robots'),
  xRobotsTag: text('x_robots_tag'),
  isIndexable: boolean('is_indexable'),
  redirectChain: jsonb('redirect_chain').$type<RedirectHop[]>(),
  gscIndexStatus: gscIndexStatusEnum('gsc_index_status'),
  gscCheckedAt: timestamp('gsc_checked_at', { withTimezone: true }),
  nextGscCheckAt: timestamp('next_gsc_check_at', { withTimezone: true }),
  serpIndexStatus: serpIndexStatusEnum('serp_index_status'),
  serpIndexCheckedAt: timestamp('serp_index_checked_at', { withTimezone: true }),
  gscClicks: integer('gsc_clicks'),
  gscImpressions: integer('gsc_impressions'),
  gscCtr: doublePrecision('gsc_ctr'),
  gscPosition: doublePrecision('gsc_position'),
  gscPerfSyncedAt: timestamp('gsc_perf_synced_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const linkChecks = pgTable('link_checks', {
  id: uuid('id').primaryKey().defaultRandom(),
  linkId: uuid('link_id').notNull(),
  checkedAt: timestamp('checked_at', { withTimezone: true }).notNull().defaultNow(),
  result: linkStatusEnum('result').notNull(),
  httpStatus: integer('http_status'),
  foundHref: text('found_href'),
  foundAnchor: text('found_anchor'),
  errorMessage: text('error_message'),
  durationMs: integer('duration_ms'),
  foundRel: text('found_rel').array(),
  isDofollow: boolean('is_dofollow'),
  metaRobots: text('meta_robots'),
  xRobotsTag: text('x_robots_tag'),
  isIndexable: boolean('is_indexable'),
  redirectChain: jsonb('redirect_chain').$type<RedirectHop[]>(),
})

export const gscUrlInspections = pgTable('gsc_url_inspections', {
  id: uuid('id').primaryKey().defaultRandom(),
  linkId: uuid('link_id').notNull(),
  inspectedAt: timestamp('inspected_at', { withTimezone: true }).notNull().defaultNow(),
  verdict: gscIndexStatusEnum('verdict').notNull(),
  coverageState: text('coverage_state'),
  crawledAs: text('crawled_as'),
  indexingState: text('indexing_state'),
  pageFetchState: text('page_fetch_state'),
  errorMessage: text('error_message'),
  raw: jsonb('raw'),
})

export const linkSerpInspections = pgTable('link_serp_inspections', {
  id: uuid('id').primaryKey().defaultRandom(),
  linkId: uuid('link_id').notNull(),
  inspectedAt: timestamp('inspected_at', { withTimezone: true }).notNull().defaultNow(),
  verdict: text('verdict').notNull(),
  httpStatus: integer('http_status'),
  errorMessage: text('error_message'),
  durationMs: integer('duration_ms'),
  provider: text('provider'),
  rawSnippet: text('raw_snippet'),
})

export const googleConnections = pgTable('google_connections', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull(),
  email: text('email'),
  accessTokenEnc: text('access_token_enc').notNull(),
  refreshTokenEnc: text('refresh_token_enc').notNull(),
  scopes: text('scopes').array().notNull().default([]),
  expiryDate: timestamp('expiry_date', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const gscQuotaCounters = pgTable('gsc_quota_counters', {
  id: uuid('id').primaryKey().defaultRandom(),
  propertyUri: text('property_uri').notNull(),
  day: text('day').notNull(),
  used: integer('used').notNull().default(0),
})

export const gscPageMetrics = pgTable('gsc_page_metrics', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull(),
  linkId: uuid('link_id'),
  pageUrl: text('page_url').notNull(),
  period: text('period').notNull().default('28d'),
  periodStart: text('period_start').notNull(),
  periodEnd: text('period_end').notNull(),
  clicks: integer('clicks').notNull().default(0),
  impressions: integer('impressions').notNull().default(0),
  ctr: doublePrecision('ctr').notNull().default(0),
  position: doublePrecision('position').notNull().default(0),
  syncedAt: timestamp('synced_at', { withTimezone: true }).notNull().defaultNow(),
})

export const gscPropertyDaily = pgTable('gsc_property_daily', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull(),
  date: text('date').notNull(),
  clicks: integer('clicks').notNull().default(0),
  impressions: integer('impressions').notNull().default(0),
  ctr: doublePrecision('ctr').notNull().default(0),
  position: doublePrecision('position').notNull().default(0),
})

export const gaPropertyDaily = pgTable('ga_property_daily', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull(),
  date: text('date').notNull(),
  sessions: integer('sessions').notNull().default(0),
  totalUsers: integer('total_users').notNull().default(0),
  engagedSessions: integer('engaged_sessions').notNull().default(0),
  engagementRate: doublePrecision('engagement_rate').notNull().default(0),
}, table => [
  unique('ga_property_daily_project_date_unique').on(table.projectId, table.date),
])

export const gaPageMetrics = pgTable('ga_page_metrics', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull(),
  pagePath: text('page_path').notNull(),
  period: text('period').notNull().default('28d'),
  periodStart: text('period_start').notNull(),
  periodEnd: text('period_end').notNull(),
  sessions: integer('sessions').notNull().default(0),
  totalUsers: integer('total_users').notNull().default(0),
  engagedSessions: integer('engaged_sessions').notNull().default(0),
  engagementRate: doublePrecision('engagement_rate').notNull().default(0),
  syncedAt: timestamp('synced_at', { withTimezone: true }).notNull().defaultNow(),
})

export const sitePageSourceEnum = pgEnum('site_page_source', ['sitemap', 'manual'])

export const sitemapImportJobStatusEnum = pgEnum('sitemap_import_job_status', [
  'pending',
  'running',
  'done',
  'error',
])

export const pageGroups = pgTable('page_groups', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull(),
  name: text('name').notNull(),
  color: text('color').notNull().default('#64748b'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const sitePages = pgTable('site_pages', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull(),
  url: text('url').notNull(),
  path: text('path').notNull(),
  source: sitePageSourceEnum('source').notNull().default('manual'),
  archivedAt: timestamp('archived_at', { withTimezone: true }),
  lastAuditedAt: timestamp('last_audited_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  unique('site_pages_project_path_unique').on(table.projectId, table.path),
])

export const pageGroupLinks = pgTable('page_group_links', {
  id: uuid('id').primaryKey().defaultRandom(),
  sitePageId: uuid('site_page_id').notNull(),
  groupId: uuid('group_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  unique('page_group_links_unique').on(table.sitePageId, table.groupId),
])

export const keywordSegments = pgTable('keyword_segments', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull(),
  name: text('name').notNull(),
  color: text('color').notNull().default('#64748b'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  unique('keyword_segments_project_name_unique').on(table.projectId, table.name),
])

export const keywords = pgTable('keywords', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull(),
  phrase: text('phrase').notNull(),
  locale: text('locale'),
  frequency: integer('frequency'),
  segmentId: uuid('segment_id'),
  priority: integer('priority').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  unique('keywords_project_phrase_unique').on(table.projectId, table.phrase),
])

export const sitePageKeywords = pgTable('site_page_keywords', {
  id: uuid('id').primaryKey().defaultRandom(),
  sitePageId: uuid('site_page_id').notNull(),
  keywordId: uuid('keyword_id').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  unique('site_page_keywords_unique').on(table.sitePageId, table.keywordId),
])

export const sitePageSnapshots = pgTable('site_page_snapshots', {
  id: uuid('id').primaryKey().defaultRandom(),
  sitePageId: uuid('site_page_id').notNull(),
  fetchedAt: timestamp('fetched_at', { withTimezone: true }).notNull().defaultNow(),
  httpStatus: integer('http_status'),
  title: text('title'),
  metaDescription: text('meta_description'),
  h1: text('h1'),
  canonical: text('canonical'),
  metaRobots: text('meta_robots'),
  xRobotsTag: text('x_robots_tag'),
  hreflang: jsonb('hreflang'),
  imagesSummary: jsonb('images_summary'),
  images: jsonb('images'),
  linksSummary: jsonb('links_summary'),
  links: jsonb('links'),
  headingsSummary: jsonb('headings_summary'),
  headings: jsonb('headings'),
  textHash: text('text_hash'),
  textExcerpt: text('text_excerpt'),
  errorMessage: text('error_message'),
})

export const sitemapImportJobs = pgTable('sitemap_import_jobs', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull(),
  userId: uuid('user_id').notNull(),
  status: sitemapImportJobStatusEnum('status').notNull().default('pending'),
  sitemapUrl: text('sitemap_url'),
  groupIds: jsonb('group_ids').$type<string[]>().notNull().default([]),
  totalCount: integer('total_count').notNull().default(0),
  doneCount: integer('done_count').notNull().default(0),
  importedCount: integer('imported_count').notNull().default(0),
  errorMessage: text('error_message'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const driveAttachmentRoleEnum = pgEnum('drive_attachment_role', [
  'text_source',
  'meta_source',
  'tz',
  'audit',
  'links_sheet',
  'keywords_sheet',
  'texts_sheet',
  'other',
])

export const driveAttachmentEntityTypeEnum = pgEnum('drive_attachment_entity_type', [
  'site-page',
  'keyword',
  'link',
  'project',
])

export const driveAttachments = pgTable('drive_attachments', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull(),
  driveFileId: text('drive_file_id').notNull(),
  mimeType: text('mime_type').notNull(),
  name: text('name').notNull(),
  url: text('url'),
  role: driveAttachmentRoleEnum('role').notNull().default('other'),
  entityType: driveAttachmentEntityTypeEnum('entity_type'),
  entityId: uuid('entity_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const sitePageReferences = pgTable('site_page_references', {
  sitePageId: uuid('site_page_id').primaryKey(),
  expectedTitle: text('expected_title'),
  expectedMetaDescription: text('expected_meta_description'),
  expectedH1: text('expected_h1'),
  referenceTextHash: text('reference_text_hash'),
  referenceTextExcerpt: text('reference_text_excerpt'),
  metaSyncedAt: timestamp('meta_synced_at', { withTimezone: true }),
  textSyncedAt: timestamp('text_synced_at', { withTimezone: true }),
  metaError: text('meta_error'),
  textError: text('text_error'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const textDocumentStatusEnum = pgEnum('text_document_status', [
  'draft',
  'tz_ready',
  'in_progress',
  'review',
  'done',
])

export const textDocuments = pgTable('text_documents', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull(),
  sitePageId: uuid('site_page_id'),
  title: text('title').notNull().default('Untitled'),
  status: textDocumentStatusEnum('status').notNull().default('draft'),
  brief: jsonb('brief').$type<Record<string, unknown>>().notNull().default({}),
  tzMarkdown: text('tz_markdown').notNull().default(''),
  bodyMarkdown: text('body_markdown').notNull().default(''),
  metaTitle: text('meta_title').notNull().default(''),
  metaDescription: text('meta_description').notNull().default(''),
  slug: text('slug').notNull().default(''),
  editorPrefs: jsonb('editor_prefs').notNull().default({}),
  sources: jsonb('sources').$type<Array<Record<string, unknown>>>().notNull().default([]),
  driveFileId: text('drive_file_id'),
  driveUrl: text('drive_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const textDocumentRevisions = pgTable('text_document_revisions', {
  id: uuid('id').primaryKey().defaultRandom(),
  documentId: uuid('document_id').notNull(),
  title: text('title').notNull(),
  status: textDocumentStatusEnum('status').notNull(),
  tzMarkdown: text('tz_markdown').notNull().default(''),
  bodyMarkdown: text('body_markdown').notNull().default(''),
  metaTitle: text('meta_title').notNull().default(''),
  metaDescription: text('meta_description').notNull().default(''),
  slug: text('slug').notNull().default(''),
  createdBy: uuid('created_by'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

const pool = new pg.Pool({ connectionString: env.DATABASE_URL })
export const db = drizzle(pool)
