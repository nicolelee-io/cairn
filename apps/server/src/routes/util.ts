import type { Context } from 'hono'
import type { ZodType, z } from 'zod'
import type { AuthEnv } from '../auth/middleware.ts'
import type { Db } from '../db/index.ts'
import { BadCursorError } from '../repo/cursor.ts'
import { createRepos } from '../repo/index.ts'

/** Handlers get a repo bundle already scoped to the session's user; they never see the schema. */
export const reposFor = (db: Db, c: Context<AuthEnv>) => createRepos(db, c.get('userId'))

/** Parses a JSON body; null means "respond 400". */
export async function parseBody<S extends ZodType>(
  c: Context,
  schema: S,
): Promise<z.infer<S> | null> {
  const parsed = schema.safeParse(await c.req.json().catch(() => null))
  return parsed.success ? parsed.data : null
}

export const badRequest = (c: Context) => c.json({ error: 'invalid_request' }, 400)
export const notFound = (c: Context) => c.json({ error: 'not_found' }, 404)

/**
 * Answers with one page of a list, or a 400 for a malformed cursor; any other error stays a 500. The
 * return type is spelled out because Hono's inferred one is too long for the compiler to write down.
 */
export function pageOr400<T extends object>(c: Context, page: () => T): Response {
  try {
    return c.json(page())
  } catch (e) {
    if (e instanceof BadCursorError) return badRequest(c)
    throw e
  }
}
