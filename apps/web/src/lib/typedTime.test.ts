import { describe, expect, it } from 'vitest'
import { parseTypedTime } from './typedTime.ts'

describe('parseTypedTime', () => {
  it('reads AM and PM in their usual spellings', () => {
    expect(parseTypedTime('3:45 pm', false)).toBe('15:45')
    expect(parseTypedTime('3:45p', false)).toBe('15:45')
    expect(parseTypedTime('3:45 P.M.', false)).toBe('15:45')
    expect(parseTypedTime('345p', false)).toBe('15:45')
    expect(parseTypedTime('3 pm', false)).toBe('15:00')
    expect(parseTypedTime('9:05 am', true)).toBe('09:05')
    expect(parseTypedTime('12:30 am', true)).toBe('00:30')
    expect(parseTypedTime('12 pm', false)).toBe('12:00')
  })

  it('reads a 24-hour clock with or without the colon', () => {
    expect(parseTypedTime('15:45', false)).toBe('15:45')
    expect(parseTypedTime('1545', false)).toBe('15:45')
    expect(parseTypedTime('0:10', true)).toBe('00:10')
    expect(parseTypedTime('23.59', false)).toBe('23:59')
  })

  it('keeps the half of the day already shown when none is typed', () => {
    expect(parseTypedTime('3:45', true)).toBe('15:45')
    expect(parseTypedTime('3:45', false)).toBe('03:45')
    expect(parseTypedTime('9', true)).toBe('21:00')
    expect(parseTypedTime('12', false)).toBe('00:00')
    expect(parseTypedTime(' 7:5 ', false)).toBe('07:05')
  })

  it('refuses what is not a time', () => {
    for (const bad of ['', 'noon', '24:00', '3:60', '13 pm', '0 am', '12345', '123:45', '3:45 x'])
      expect(parseTypedTime(bad, false), bad).toBeNull()
  })
})
