import { Hono } from 'hono'
import { describe, expect, it } from 'vitest'
import { BadCursorError, parseCursor } from '../repo/cursor.ts'
import { pageOr400 } from './util.ts'

const answer = (page: () => object) => {
  const app = new Hono()
  app.get('/', (c) => pageOr400(c, page))
  app.onError((_e, c) => c.json({ error: 'internal' }, 500))
  return app.request('/')
}

describe('pageOr400', () => {
  it('answers 400 for a malformed cursor only', async () => {
    expect((await answer(() => ({ items: [] }))).status).toBe(200)
    expect((await answer(() => ({ at: parseCursor('junk') }))).status).toBe(400)
    const broken = () => {
      throw new Error('disk I/O error')
    }
    expect((await answer(broken)).status).toBe(500)
  })

  it('takes a missing cursor as the first page', () => {
    expect(parseCursor(undefined)).toBeNull()
    expect(() => parseCursor('junk')).toThrow(BadCursorError)
  })
})
