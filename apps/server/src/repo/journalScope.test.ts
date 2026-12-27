import { beforeEach, describe, expect, it } from 'vitest'
import { addUser, memoryDb } from '../test-helpers.ts'
import { createRepos } from './index.ts'

let repos: ReturnType<typeof createRepos>
let shown: string
let hidden: string

const place = {
  latitude: 1,
  longitude: 2,
  placeName: 'Here',
  locality: null,
  region: null,
  country: null,
  address: null,
  googlePlaceId: null,
}

/** An entry with a place and a photo; returns its id. */
function write(journalId: string, iso: string, word: string) {
  const photo = `photo-${word}`
  repos.photos.add({ id: photo, originalPath: photo, mime: 'image/jpeg', bytes: 1, sha256: photo })
  return repos.entries.create({
    journalId,
    bodyMd: `${word}\n\n![](photo:${photo})`,
    createdAt: Date.parse(iso),
    timezone: 'UTC',
    location: place,
  }).id
}

beforeEach(async () => {
  const { db } = memoryDb()
  repos = createRepos(db, (await addUser(db, 'a')).id)
  shown = repos.journals.create({ name: 'Shown' }).id
  hidden = repos.journals.create({ name: 'Hidden', hideFromAll: true }).id
})

describe('a journal hidden from All Entries', () => {
  let a: string
  let b: string
  beforeEach(() => {
    a = write(shown, '2025-05-10T12:00:00Z', 'apple')
    b = write(hidden, '2025-05-09T12:00:00Z', 'banana')
    write(hidden, '2025-03-01T12:00:00Z', 'cherry')
  })

  it('stays out of the list, map, media, calendar and month picker', () => {
    expect(repos.entries.timeline().items.map((i) => i.id)).toEqual([a])
    expect(repos.entries.timeline({ includeArchived: true }).items.map((i) => i.id)).toEqual([a])
    const map = repos.entries.mapPoints()
    expect([map.total, map.points.map((p) => p.id)]).toEqual([1, [a]])
    expect(repos.gallery.page().items.map((i) => i.entryId)).toEqual([a])
    expect(repos.insights.month('2025-05').days.map((d) => d.day)).toEqual(['2025-05-10'])
    expect(repos.insights.day('2025-05-09').items).toEqual([])
    expect(repos.insights.firstMonth()).toBe('2025-05')
    expect(repos.insights.monthsWithEntries()).toEqual(['2025-05'])
  })

  it('stays out of On this day', () => {
    expect(repos.insights.onThisDay('2026-05-09').years).toEqual([])
    expect(repos.insights.onThisDay('2026-05-10').years).toHaveLength(1)
  })

  it('shows everything when it is the journal asked for', () => {
    expect(repos.entries.timeline({ journalId: hidden }).items).toHaveLength(2)
    expect(repos.entries.mapPoints({ journalId: hidden }).total).toBe(2)
    expect(repos.gallery.page({ journalId: hidden }).items).toHaveLength(2)
    expect(repos.insights.month('2025-05', hidden).days).toHaveLength(1)
    expect(repos.insights.day('2025-05-09', hidden).items).toHaveLength(1)
    expect(repos.insights.monthsWithEntries(hidden)).toEqual(['2025-03', '2025-05'])
    expect(repos.insights.details('2025-05-10', hidden).entries).toBe(2)
  })

  it('is still searched and still counts in Insights', () => {
    expect(repos.search.search({ q: 'banana' }).items.map((i) => i.id)).toEqual([b])
    const stats = repos.insights.stats('2025-05-10', 'all')
    expect(stats.currentStreak).toBe(2)
    expect(repos.insights.month('2025-05', undefined, true).days).toHaveLength(2)
    expect(repos.insights.day('2025-05-09', undefined, true).items).toHaveLength(1)
  })

  it('leaves the Details counts but not the streaks, which agree with Insights', () => {
    const d = repos.insights.details('2025-05-10')
    expect(d).toMatchObject({ entries: 1, days: 1, media: 1, currentStreak: 2, longestStreak: 2 })
  })

  it('comes back when shown again, and stays out while archived', () => {
    repos.journals.update(hidden, { hideFromAll: false })
    expect(repos.entries.timeline().items).toHaveLength(3)
    repos.journals.update(hidden, { archived: true })
    expect(repos.entries.timeline().items).toHaveLength(1)
  })
})
