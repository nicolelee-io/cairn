import { decodeCursor } from '@cairn/shared'

/** A page cursor the server never gave out; the routes answer 400 (`pageOr400` in routes/util.ts). */
export class BadCursorError extends Error {
  constructor() {
    super('bad cursor')
  }
}

/** Reads a list's cursor: null for the first page, throws `BadCursorError` if it is malformed. */
export function parseCursor(cursor: string | undefined) {
  if (!cursor) return null
  const at = decodeCursor(cursor)
  if (!at) throw new BadCursorError()
  return at
}
