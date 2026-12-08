import type {
  AuditLogChange,
  GscIndexStatus,
  LinkDiscoverMatch,
  RedirectHop,
  SerpIndexStatus,
  SitePageHeading,
  SitePageHeadingsSummary,
  SitePageHreflang,
  SitePageImage,
  SitePageImagesSummary,
  SitePageLinksSummary,
  SitePageOutgoingLink,
} from '@seo/shared'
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

export const languages = pgTable('languages', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  code: text('code').notNull().unique(),
  priority: integer('priority').notNull().default(0),
  main: boolean('main').notNull().default(false),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const userRoles = pgTable('user_roles', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull().unique(),
  permissions: text('permissions').array().notNull().default([]),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  login: text('login').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  name: text('name').notNull(),
  roleId: uuid('role_id')
    .notNull()
    .references(() => userRoles.id),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const googleConnections = pgTable('google_connections', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  email: text('email'),
  accessTokenEnc: text('access_token_enc').notNull(),
  refreshTokenEnc: text('refresh_token_enc').notNull(),
  scopes: text('scopes').array().notNull().default([]),
  expiryDate: timestamp('expiry_date', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  unique('google_connections_user_email_unique').on(table.userId, table.email),
])

export const projects = pgTable('projects', {
  id: uuid('id').primaryKey().defaultRandom(),
  ownerId: uuid('owner_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  domain: text('domain').notNull(),
  priority: integer('priority').notNull().default(0),
  gscPropertyUri: text('gsc_property_uri'),
  gaPropertyId: text('ga_property_id'),
  driveFolderId: text('drive_folder_id'),
  contentSelector: text('content_selector'),
  masterSheetId: text('master_sheet_id'),
  googleConnectionId: uuid('google_connection_id').references(() => googleConnections.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  unique('projects_owner_domain_unique').on(table.ownerId, table.domain),
])

export const projectMembers = pgTable('project_members', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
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
  projectId: uuid('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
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

export type GoalRow = typeof goals.$inferSelect
export type GoalInsert = typeof goals.$inferInsert

export const reportStatusEnum = pgEnum('report_status', ['syncing', 'ready', 'failed'])
export const reportPeriodEnum = pgEnum('report_period', ['7d', '28d'])

export const reports = pgTable('reports', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  period: reportPeriodEnum('period').notNull().default('28d'),
  periodStart: text('period_start').notNull(),
  periodEnd: text('period_end').notNull(),
  status: reportStatusEnum('status').notNull().default('syncing'),
  title: text('title'),
  syncError: text('sync_error'),
  snapshot: jsonb('snapshot').$type<Record<string, unknown>>(),
  driveFileId: text('drive_file_id'),
  driveUrl: text('drive_url'),
  readyAt: timestamp('ready_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export type ReportRow = typeof reports.$inferSelect
export type ReportInsert = typeof reports.$inferInsert

export const notifications = pgTable('notifications', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  type: notificationTypeEnum('type').notNull(),
  projectId: uuid('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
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
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  type: notificationTypeEnum('type').notNull(),
  enabled: boolean('enabled').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  unique('notification_preferences_user_type_unique').on(table.userId, table.type),
])

export const linkCategories = pgTable('link_categories', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  color: text('color').notNull().default('#64748b'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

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

export const links = pgTable('links', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  categoryId: uuid('category_id').references(() => linkCategories.id, {
    onDelete: 'set null',
  }),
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
  serpIndexStatus: serpIndexStatusEnum('serp_index_status').$type<SerpIndexStatus>(),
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
  linkId: uuid('link_id')
    .notNull()
    .references(() => links.id, { onDelete: 'cascade' }),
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
  linkId: uuid('link_id')
    .notNull()
    .references(() => links.id, { onDelete: 'cascade' }),
  inspectedAt: timestamp('inspected_at', { withTimezone: true }).notNull().defaultNow(),
  verdict: gscIndexStatusEnum('verdict').notNull().$type<GscIndexStatus>(),
  coverageState: text('coverage_state'),
  crawledAs: text('crawled_as'),
  indexingState: text('indexing_state'),
  pageFetchState: text('page_fetch_state'),
  errorMessage: text('error_message'),
  raw: jsonb('raw'),
})

export const linkSerpInspections = pgTable('link_serp_inspections', {
  id: uuid('id').primaryKey().defaultRandom(),
  linkId: uuid('link_id')
    .notNull()
    .references(() => links.id, { onDelete: 'cascade' }),
  inspectedAt: timestamp('inspected_at', { withTimezone: true }).notNull().defaultNow(),
  verdict: text('verdict').notNull(),
  httpStatus: integer('http_status'),
  errorMessage: text('error_message'),
  durationMs: integer('duration_ms'),
  provider: text('provider'),
  rawSnippet: text('raw_snippet'),
})

export const gscQuotaCounters = pgTable('gsc_quota_counters', {
  id: uuid('id').primaryKey().defaultRandom(),
  propertyUri: text('property_uri').notNull(),
  day: text('day').notNull(),
  used: integer('used').notNull().default(0),
}, table => [
  unique('gsc_quota_property_day_unique').on(table.propertyUri, table.day),
])

export const gscPageMetrics = pgTable('gsc_page_metrics', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  linkId: uuid('link_id').references(() => links.id, { onDelete: 'set null' }),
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
  projectId: uuid('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  date: text('date').notNull(),
  clicks: integer('clicks').notNull().default(0),
  impressions: integer('impressions').notNull().default(0),
  ctr: doublePrecision('ctr').notNull().default(0),
  position: doublePrecision('position').notNull().default(0),
}, table => [
  unique('gsc_property_daily_project_date_unique').on(table.projectId, table.date),
])

export const gaPropertyDaily = pgTable('ga_property_daily', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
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
  projectId: uuid('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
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

export const auditLogs = pgTable('audit_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  resourceType: text('resource_type').notNull(),
  resourceId: uuid('resource_id').notNull(),
  action: text('action').notNull(),
  changes: jsonb('changes').$type<AuditLogChange[]>().notNull().default([]),
  createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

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
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  status: linkDiscoverJobStatusEnum('status').notNull().default('pending'),
  totalCount: integer('total_count').notNull().default(0),
  doneCount: integer('done_count').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const linkDiscoverItems = pgTable('link_discover_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  jobId: uuid('job_id')
    .notNull()
    .references(() => linkDiscoverJobs.id, { onDelete: 'cascade' }),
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
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  status: indexCheckJobStatusEnum('status').notNull().default('pending'),
  provider: text('provider').notNull().default('serp-html'),
  totalCount: integer('total_count').notNull().default(0),
  doneCount: integer('done_count').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const indexCheckItems = pgTable('index_check_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  jobId: uuid('job_id')
    .notNull()
    .references(() => indexCheckJobs.id, { onDelete: 'cascade' }),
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

export type LanguageRow = typeof languages.$inferSelect
export type LanguageInsert = typeof languages.$inferInsert
export type UserRoleRow = typeof userRoles.$inferSelect
export type UserRoleInsert = typeof userRoles.$inferInsert
export type UserRow = typeof users.$inferSelect
export type UserInsert = typeof users.$inferInsert
export type ProjectRow = typeof projects.$inferSelect
export type ProjectInsert = typeof projects.$inferInsert
export type ProjectMemberRow = typeof projectMembers.$inferSelect
export type ProjectMemberInsert = typeof projectMembers.$inferInsert
export type NotificationRow = typeof notifications.$inferSelect
export type NotificationInsert = typeof notifications.$inferInsert
export type NotificationPreferenceRow = typeof notificationPreferences.$inferSelect
export type NotificationPreferenceInsert = typeof notificationPreferences.$inferInsert
export type LinkCategoryRow = typeof linkCategories.$inferSelect
export type LinkCategoryInsert = typeof linkCategories.$inferInsert
export type LinkRow = typeof links.$inferSelect
export type LinkInsert = typeof links.$inferInsert
export type LinkCheckRow = typeof linkChecks.$inferSelect
export type LinkCheckInsert = typeof linkChecks.$inferInsert
export type GscUrlInspectionRow = typeof gscUrlInspections.$inferSelect
export type GscUrlInspectionInsert = typeof gscUrlInspections.$inferInsert
export type LinkSerpInspectionRow = typeof linkSerpInspections.$inferSelect
export type LinkSerpInspectionInsert = typeof linkSerpInspections.$inferInsert
export type GscPageMetricsRow = typeof gscPageMetrics.$inferSelect
export type GscPageMetricsInsert = typeof gscPageMetrics.$inferInsert
export type GscPropertyDailyRow = typeof gscPropertyDaily.$inferSelect
export type GscPropertyDailyInsert = typeof gscPropertyDaily.$inferInsert
export type GaPropertyDailyRow = typeof gaPropertyDaily.$inferSelect
export type GaPropertyDailyInsert = typeof gaPropertyDaily.$inferInsert
export type GaPageMetricsRow = typeof gaPageMetrics.$inferSelect
export type GaPageMetricsInsert = typeof gaPageMetrics.$inferInsert
export type GoogleConnectionRow = typeof googleConnections.$inferSelect
export type GoogleConnectionInsert = typeof googleConnections.$inferInsert
export type AuditLogRow = typeof auditLogs.$inferSelect
export type AuditLogInsert = typeof auditLogs.$inferInsert
export type LinkDiscoverJobRow = typeof linkDiscoverJobs.$inferSelect
export type LinkDiscoverJobInsert = typeof linkDiscoverJobs.$inferInsert
export type LinkDiscoverItemRow = typeof linkDiscoverItems.$inferSelect
export type LinkDiscoverItemInsert = typeof linkDiscoverItems.$inferInsert
export type IndexCheckJobRow = typeof indexCheckJobs.$inferSelect
export type IndexCheckJobInsert = typeof indexCheckJobs.$inferInsert
export type IndexCheckItemRow = typeof indexCheckItems.$inferSelect
export type IndexCheckItemInsert = typeof indexCheckItems.$inferInsert

export const sitePageSourceEnum = pgEnum('site_page_source', ['sitemap', 'manual'])

export const sitemapImportJobStatusEnum = pgEnum('sitemap_import_job_status', [
  'pending',
  'running',
  'done',
  'error',
])

export const pageGroups = pgTable('page_groups', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  color: text('color').notNull().default('#64748b'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const sitePages = pgTable('site_pages', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  url: text('url').notNull(),
  path: text('path').notNull(),
  source: sitePageSourceEnum('source').notNull().default('manual'),
  archivedAt: timestamp('archived_at', { withTimezone: true }),
  lastAuditedAt: timestamp('last_audited_at', { withTimezone: true }),
  /** Text Editor brief (Stage 25). */
  textBrief: jsonb('text_brief').$type<Record<string, unknown>>(),
  textDraft: text('text_draft'),
  textDraftUpdatedAt: timestamp('text_draft_updated_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  unique('site_pages_project_path_unique').on(table.projectId, table.path),
])

export const pageGroupLinks = pgTable('page_group_links', {
  id: uuid('id').primaryKey().defaultRandom(),
  sitePageId: uuid('site_page_id')
    .notNull()
    .references(() => sitePages.id, { onDelete: 'cascade' }),
  groupId: uuid('group_id')
    .notNull()
    .references(() => pageGroups.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  unique('page_group_links_unique').on(table.sitePageId, table.groupId),
])

/** Semantic-core segments (dictionary). */
export const keywordSegments = pgTable('keyword_segments', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  color: text('color').notNull().default('#64748b'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  unique('keyword_segments_project_name_unique').on(table.projectId, table.name),
])

/** Project-wide semantic core (Stage 15). */
export const keywords = pgTable('keywords', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  phrase: text('phrase').notNull(),
  locale: text('locale'),
  frequency: integer('frequency'),
  priority: integer('priority').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  unique('keywords_project_phrase_unique').on(table.projectId, table.phrase),
])

/** Keyword ↔ Segment (M2M). */
export const keywordSegmentLinks = pgTable('keyword_segment_links', {
  id: uuid('id').primaryKey().defaultRandom(),
  keywordId: uuid('keyword_id')
    .notNull()
    .references(() => keywords.id, { onDelete: 'cascade' }),
  segmentId: uuid('segment_id')
    .notNull()
    .references(() => keywordSegments.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  unique('keyword_segment_links_unique').on(table.keywordId, table.segmentId),
])

/** Attach: SitePage ↔ Keyword catalog. */
export const sitePageKeywords = pgTable('site_page_keywords', {
  id: uuid('id').primaryKey().defaultRandom(),
  sitePageId: uuid('site_page_id')
    .notNull()
    .references(() => sitePages.id, { onDelete: 'cascade' }),
  keywordId: uuid('keyword_id')
    .notNull()
    .references(() => keywords.id, { onDelete: 'cascade' }),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  unique('site_page_keywords_unique').on(table.sitePageId, table.keywordId),
])

export const sitePageSnapshots = pgTable('site_page_snapshots', {
  id: uuid('id').primaryKey().defaultRandom(),
  sitePageId: uuid('site_page_id')
    .notNull()
    .references(() => sitePages.id, { onDelete: 'cascade' }),
  fetchedAt: timestamp('fetched_at', { withTimezone: true }).notNull().defaultNow(),
  httpStatus: integer('http_status'),
  title: text('title'),
  metaDescription: text('meta_description'),
  h1: text('h1'),
  canonical: text('canonical'),
  metaRobots: text('meta_robots'),
  xRobotsTag: text('x_robots_tag'),
  hreflang: jsonb('hreflang').$type<SitePageHreflang[]>(),
  imagesSummary: jsonb('images_summary').$type<SitePageImagesSummary>(),
  images: jsonb('images').$type<SitePageImage[]>(),
  linksSummary: jsonb('links_summary').$type<SitePageLinksSummary>(),
  links: jsonb('links').$type<SitePageOutgoingLink[]>(),
  headingsSummary: jsonb('headings_summary').$type<SitePageHeadingsSummary>(),
  headings: jsonb('headings').$type<SitePageHeading[]>(),
  textHash: text('text_hash'),
  textExcerpt: text('text_excerpt'),
  errorMessage: text('error_message'),
})

export const sitemapImportJobs = pgTable('sitemap_import_jobs', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  status: sitemapImportJobStatusEnum('status').notNull().default('pending'),
  sitemapUrl: text('sitemap_url'),
  /** Page groups to attach to imported pages. */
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

/** Polymorphic Drive file refs attached to project entities (metadata only). */
export const driveAttachments = pgTable('drive_attachments', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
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

/** Cached expected meta/text from Drive attachments (Stage 20). */
export const sitePageReferences = pgTable('site_page_references', {
  sitePageId: uuid('site_page_id')
    .primaryKey()
    .references(() => sitePages.id, { onDelete: 'cascade' }),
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

export type PageGroupRow = typeof pageGroups.$inferSelect
export type PageGroupInsert = typeof pageGroups.$inferInsert
export type SitePageRow = typeof sitePages.$inferSelect
export type SitePageInsert = typeof sitePages.$inferInsert
export type PageGroupLinkRow = typeof pageGroupLinks.$inferSelect
export type PageGroupLinkInsert = typeof pageGroupLinks.$inferInsert
export type KeywordSegmentRow = typeof keywordSegments.$inferSelect
export type KeywordSegmentInsert = typeof keywordSegments.$inferInsert
export type KeywordRow = typeof keywords.$inferSelect
export type KeywordInsert = typeof keywords.$inferInsert
export type KeywordSegmentLinkRow = typeof keywordSegmentLinks.$inferSelect
export type KeywordSegmentLinkInsert = typeof keywordSegmentLinks.$inferInsert
export type SitePageKeywordRow = typeof sitePageKeywords.$inferSelect
export type SitePageKeywordInsert = typeof sitePageKeywords.$inferInsert
export type SitePageSnapshotRow = typeof sitePageSnapshots.$inferSelect
export type SitePageSnapshotInsert = typeof sitePageSnapshots.$inferInsert
export type SitemapImportJobRow = typeof sitemapImportJobs.$inferSelect
export type SitemapImportJobInsert = typeof sitemapImportJobs.$inferInsert
export type DriveAttachmentRow = typeof driveAttachments.$inferSelect
export type DriveAttachmentInsert = typeof driveAttachments.$inferInsert
export type SitePageReferenceRow = typeof sitePageReferences.$inferSelect
export type SitePageReferenceInsert = typeof sitePageReferences.$inferInsert

export const textDocumentStatusEnum = pgEnum('text_document_status', [
  'draft',
  'tz_ready',
  'in_progress',
  'review',
  'done',
])

export type TextDocumentSourceRow = {
  id: string
  kind: 'url' | 'paste'
  label: string
  url?: string | null
  text: string
  createdAt?: string
}

export type TextEditorPrefsRow = {
  width: 'narrow' | 'comfortable' | 'wide'
  fontSize: number
  lineHeight: number
}

export const textDocuments = pgTable('text_documents', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  sitePageId: uuid('site_page_id').references(() => sitePages.id, { onDelete: 'set null' }),
  title: text('title').notNull().default('Untitled'),
  status: textDocumentStatusEnum('status').notNull().default('draft'),
  brief: jsonb('brief').$type<Record<string, unknown>>().notNull().default({}),
  tzMarkdown: text('tz_markdown').notNull().default(''),
  bodyMarkdown: text('body_markdown').notNull().default(''),
  metaTitle: text('meta_title').notNull().default(''),
  metaDescription: text('meta_description').notNull().default(''),
  slug: text('slug').notNull().default(''),
  editorPrefs: jsonb('editor_prefs').$type<TextEditorPrefsRow>().notNull().default({
    width: 'comfortable',
    fontSize: 17,
    lineHeight: 1.8,
  }),
  sources: jsonb('sources').$type<TextDocumentSourceRow[]>().notNull().default([]),
  driveFileId: text('drive_file_id'),
  driveUrl: text('drive_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const textDocumentRevisions = pgTable('text_document_revisions', {
  id: uuid('id').primaryKey().defaultRandom(),
  documentId: uuid('document_id')
    .notNull()
    .references(() => textDocuments.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  status: textDocumentStatusEnum('status').notNull(),
  tzMarkdown: text('tz_markdown').notNull().default(''),
  bodyMarkdown: text('body_markdown').notNull().default(''),
  metaTitle: text('meta_title').notNull().default(''),
  metaDescription: text('meta_description').notNull().default(''),
  slug: text('slug').notNull().default(''),
  createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export type TextDocumentRow = typeof textDocuments.$inferSelect
export type TextDocumentInsert = typeof textDocuments.$inferInsert
export type TextDocumentRevisionRow = typeof textDocumentRevisions.$inferSelect
export type TextDocumentRevisionInsert = typeof textDocumentRevisions.$inferInsert
