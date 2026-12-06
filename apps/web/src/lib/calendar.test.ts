import { describe, expect, it } from 'vitest'
import { monthGrid } from './calendar.ts'

describe('monthGrid', () => {
  it('pads to Sunday-first weeks (October 2026 starts on a Thursday)', () => {
    const { label, weeks } = monthGrid(2026, 10)
    expect(label).toBe('October 2026')
    expect(weeks[0]).toEqual([null, null, null, null, 1, 2, 3])
    expect(weeks[weeks.length - 1]).toEqual([25, 26, 27, 28, 29, 30, 31])
    expect(weeks.every((w) => w.length === 7)).toBe(true)
  })

  it('handles leap Februaries and months that fill the grid exactly', () => {
    const feb = monthGrid(2024, 2)
      .weeks.flat()
      .filter((d) => d !== null)
    expect(feb).toHaveLength(29)
    // February 2026 starts on a Sunday and has 28 days: four full weeks, no padding.
    const exact = monthGrid(2026, 2)
    expect(exact.weeks).toHaveLength(4)
    expect(exact.weeks.flat()).not.toContain(null)
  })

  it('adds a sixth week when the month needs one', () => {
    // August 2026 starts on a Saturday with 31 days.
    expect(monthGrid(2026, 8).weeks).toHaveLength(6)
  })
  it('starts weeks on Monday when asked, with the headings to match', () => {
    // October 2026 starts on a Thursday: three blanks before it in a Monday-first week.
    const { weeks, weekdays } = monthGrid(2026, 10, 'monday')
    expect(weekdays).toEqual(['M', 'T', 'W', 'T', 'F', 'S', 'S'])
    expect(weeks[0]).toEqual([null, null, null, 1, 2, 3, 4])
    // February 2026 starts on a Sunday: the last column of the first Monday-first week.
    expect(monthGrid(2026, 2, 'monday').weeks[0]).toEqual([null, null, null, null, null, null, 1])
    expect(monthGrid(2026, 10).weekdays[0]).toBe('S')
  })

  it('starts on any day, here Saturday', () => {
    // October 2026 starts on a Thursday: five blanks after Saturday.
    const { weeks, weekdays } = monthGrid(2026, 10, 'saturday')
    expect(weekdays).toEqual(['S', 'S', 'M', 'T', 'W', 'T', 'F'])
    expect(weeks[0]).toEqual([null, null, null, null, null, 1, 2])
    expect(weeks.flat().filter((d) => d !== null)).toHaveLength(31)
  })
})
