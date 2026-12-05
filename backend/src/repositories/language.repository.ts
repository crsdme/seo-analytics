import { and, count, desc, eq, ilike, inArray, ne, or } from 'drizzle-orm'
import { db } from '../db/client.js'
import { languages, type LanguageInsert, type LanguageRow } from '../db/schema.js'
import { buildOrderBy } from '../utils/sort.js'

export type ListLanguagesRepoPayload = {
  page: number
  limit: number
  search?: string
  sort?: string
}

export async function listLanguages(
  payload: ListLanguagesRepoPayload,
): Promise<{ rows: LanguageRow[]; total: number }> {
  const conditions = []
  if (payload.search) {
    conditions.push(or(
      ilike(languages.name, `%${payload.search}%`),
      ilike(languages.code, `%${payload.search}%`),
    ))
  }
  const where = conditions.length ? and(...conditions) : undefined

  const [{ value: total }] = await db.select({ value: count() }).from(languages).where(where)
  const orderBy = buildOrderBy(
    payload.sort,
    {
      name: languages.name,
      code: languages.code,
      priority: languages.priority,
      main: languages.main,
      active: languages.active,
      createdAt: languages.createdAt,
      updatedAt: languages.updatedAt,
    },
    desc(languages.priority),
  )
  const rows = await db
    .select()
    .from(languages)
    .where(where)
    .orderBy(...orderBy)
    .limit(payload.limit)
    .offset((payload.page - 1) * payload.limit)

  return { rows, total: Number(total) }
}

export async function findLanguageById(id: string): Promise<LanguageRow | undefined> {
  const rows = await db.select().from(languages).where(eq(languages.id, id)).limit(1)
  return rows[0]
}

export async function findLanguageByCode(code: string): Promise<LanguageRow | undefined> {
  const rows = await db.select().from(languages).where(eq(languages.code, code)).limit(1)
  return rows[0]
}

export async function countLanguages(): Promise<number> {
  const [{ value }] = await db.select({ value: count() }).from(languages)
  return Number(value)
}

export async function listActiveLanguages(): Promise<LanguageRow[]> {
  return db
    .select()
    .from(languages)
    .where(eq(languages.active, true))
    .orderBy(desc(languages.priority), languages.name)
}

export async function createLanguage(data: LanguageInsert): Promise<LanguageRow> {
  const rows = await db.insert(languages).values(data).returning()
  return rows[0]!
}

export async function updateLanguage(
  id: string,
  data: Partial<Pick<LanguageRow, 'name' | 'code' | 'priority' | 'main' | 'active' | 'updatedAt'>>,
): Promise<LanguageRow | undefined> {
  const rows = await db.update(languages).set(data).where(eq(languages.id, id)).returning()
  return rows[0]
}

export async function clearMainExcept(id: string): Promise<void> {
  await db
    .update(languages)
    .set({ main: false, updatedAt: new Date() })
    .where(and(eq(languages.main, true), ne(languages.id, id)))
}

export async function removeLanguages(ids: string[]): Promise<LanguageRow[]> {
  return db.delete(languages).where(inArray(languages.id, ids)).returning()
}
