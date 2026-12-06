import { WEEK_STARTS, type WeekStart } from '@cairn/shared'

export interface MonthGrid {
  /** 'October 2026' */
  label: string
  /** Weeks starting on the account's first day; null pads the days outside the month. */
  weeks: (number | null)[][]
  /** One-letter column headings in the same order ('S', 'M', ...). */
  weekdays: string[]
}

const LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

/**
 * The calendar grid for a month (month is 1-12), with weeks starting on `weekStart` (the account's
 * `me.weekStart`). Pure date maths, no time zones involved.
 */
export function monthGrid(year: number, month: number, weekStart: WeekStart = 'sunday'): MonthGrid {
  const start = WEEK_STARTS.indexOf(weekStart)
  const first = new Date(Date.UTC(year, month - 1, 1))
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const cells: (number | null)[] = [
    ...Array<null>((first.getUTCDay() - start + 7) % 7).fill(null),
    ...Array.from({ length: days }, (_, i) => i + 1),
  ]
  while (cells.length % 7 !== 0) cells.push(null)
  const weeks = Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7))
  const label = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(first)
  const weekdays = [...LETTERS.slice(start), ...LETTERS.slice(0, start)]
  return { label, weeks, weekdays }
}
