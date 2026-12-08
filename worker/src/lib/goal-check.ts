import { isGoalTargetMet, isLowerBetterGoalMetric } from '@seo/shared'
import { and, count, eq, gte, isNull, lte } from 'drizzle-orm'
import type { Redis } from 'ioredis'
import {
  db,
  goals,
  links,
  notifications,
  projects,
  textDocumentRevisions,
  textDocuments,
} from '../db/client.js'
import { emitNotifications } from './notifications.js'

function calendarMonthBounds(now = new Date()) {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0))
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59, 999))
  return { start, end }
}

function daysLeft(end: Date, now = new Date()) {
  return Math.max(0, Math.ceil((end.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)))
}

async function countPurchased(projectId: string, start: Date, end: Date) {
  const [row] = await db
    .select({ value: count() })
    .from(links)
    .where(and(
      eq(links.projectId, projectId),
      gte(links.createdAt, start),
      lte(links.createdAt, end),
    ))
  return Number(row?.value ?? 0)
}

async function countTexts(projectId: string, start: Date, end: Date) {
  const revisionRows = await db
    .selectDistinct({ documentId: textDocumentRevisions.documentId })
    .from(textDocumentRevisions)
    .innerJoin(textDocuments, eq(textDocumentRevisions.documentId, textDocuments.id))
    .where(and(
      eq(textDocuments.projectId, projectId),
      eq(textDocumentRevisions.status, 'done'),
      gte(textDocumentRevisions.createdAt, start),
      lte(textDocumentRevisions.createdAt, end),
    ))
  if (revisionRows.length > 0) return revisionRows.length

  const [row] = await db
    .select({ value: count() })
    .from(textDocuments)
    .where(and(
      eq(textDocuments.projectId, projectId),
      eq(textDocuments.status, 'done'),
      gte(textDocuments.updatedAt, start),
      lte(textDocuments.updatedAt, end),
    ))
  return Number(row?.value ?? 0)
}

async function computeCurrent(goal: {
  projectId: string
  metric: string
  periodStart: Date | null
  periodEnd: Date | null
}) {
  const bounds = calendarMonthBounds()
  const start = goal.periodStart ?? bounds.start
  const end = goal.periodEnd ?? bounds.end
  if (goal.metric === 'links_purchase') return countPurchased(goal.projectId, start, end)
  if (goal.metric === 'texts_publish') return countTexts(goal.projectId, start, end)
  if (goal.metric === 'links_live') {
    const [row] = await db
      .select({ value: count() })
      .from(links)
      .where(and(eq(links.projectId, goal.projectId), eq(links.status, 'ok')))
    return Number(row?.value ?? 0)
  }
  return 0
}

async function alreadyNotified(goalId: string, type: 'goal.at_risk' | 'goal.achieved', since: Date) {
  const [row] = await db
    .select({ value: count() })
    .from(notifications)
    .where(and(
      eq(notifications.entityType, 'goal'),
      eq(notifications.entityId, goalId),
      eq(notifications.type, type),
      gte(notifications.createdAt, since),
    ))
  return Number(row?.value ?? 0) > 0
}

/** Daily check for monthly ops goals: at_risk near month end, achieved on cross. */
export async function runGoalChecks(connection: Redis) {
  const dayKey = `goal-check:${new Date().toISOString().slice(0, 10)}`
  const claimed = await connection.set(dayKey, '1', 'EX', 60 * 60 * 26, 'NX')
  if (claimed !== 'OK') return

  const open = await db
    .select({
      id: goals.id,
      projectId: goals.projectId,
      metric: goals.metric,
      kind: goals.kind,
      targetValue: goals.targetValue,
      periodStart: goals.periodStart,
      periodEnd: goals.periodEnd,
      title: goals.title,
      achievedAt: goals.achievedAt,
      ownerId: projects.ownerId,
    })
    .from(goals)
    .innerJoin(projects, eq(goals.projectId, projects.id))
    .where(and(eq(goals.kind, 'monthly'), isNull(goals.achievedAt)))

  const bounds = calendarMonthBounds()
  let emitted = 0

  for (const goal of open) {
    const end = goal.periodEnd ?? bounds.end
    const start = goal.periodStart ?? bounds.start
    const current = await computeCurrent(goal)
    const left = daysLeft(end)
    const label = goal.title || goal.metric

    const lowerIsBetter = isLowerBetterGoalMetric(goal.metric)
    if (isGoalTargetMet(current, goal.targetValue, lowerIsBetter)) {
      if (!(await alreadyNotified(goal.id, 'goal.achieved', start))) {
        await emitNotifications({
          type: 'goal.achieved',
          projectId: goal.projectId,
          ownerId: goal.ownerId,
          entityType: 'goal',
          entityId: goal.id,
          title: `Goal achieved: ${label}`,
          body: `${current} / ${goal.targetValue}`,
          href: '/overview',
        })
        emitted += 1
      }
      await db
        .update(goals)
        .set({ achievedAt: new Date(), updatedAt: new Date() })
        .where(eq(goals.id, goal.id))
      continue
    }

    if (left <= 5 && !isGoalTargetMet(current, goal.targetValue, lowerIsBetter)) {
      if (!(await alreadyNotified(goal.id, 'goal.at_risk', start))) {
        await emitNotifications({
          type: 'goal.at_risk',
          projectId: goal.projectId,
          ownerId: goal.ownerId,
          entityType: 'goal',
          entityId: goal.id,
          title: `Goal at risk: ${label}`,
          body: `${current} / ${goal.targetValue} · ${left}d left`,
          href: '/overview',
        })
        emitted += 1
      }
    }
  }

  if (emitted) console.log(`Goal check emitted ${emitted} notifications`)
  else console.log(`Goal check done (${open.length} open monthly goals)`)
}
