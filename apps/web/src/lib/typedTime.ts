/**
 * Reads a time typed into the time field and returns it as 24-hour 'HH:mm', or null when it isn't
 * one. Takes '3:45 pm', '3:45p', '345p', '3 pm', '15:45', '1545', '9', '9.30'. With no AM or PM,
 * an hour from 1 to 12 keeps the half of the day the field already shows (`currentPm`), so typing
 * over 2:00 PM with '3:45' gives 3:45 PM; 0 and 13-23 are read as a 24-hour clock.
 */
export function parseTypedTime(text: string, currentPm: boolean): string | null {
  const m = /^(\d{1,4})(?:[:.](\d{1,2}))?\s*(?:(a|p)\.?(?:m\.?)?)?$/.exec(text.trim().toLowerCase())
  if (!m) return null
  const [, digits, after, half] = m as unknown as [string, string, string | undefined, string?]
  let hour: number
  let minute: number
  if (after !== undefined) {
    if (digits.length > 2) return null
    hour = Number(digits)
    minute = Number(after)
  } else if (digits.length <= 2) {
    hour = Number(digits)
    minute = 0
  } else {
    // '345' is 3:45, '1545' is 15:45: the last two digits are the minutes.
    hour = Number(digits.slice(0, -2))
    minute = Number(digits.slice(-2))
  }
  if (minute > 59) return null
  if (half) {
    if (hour < 1 || hour > 12) return null
    hour = (hour % 12) + (half === 'p' ? 12 : 0)
  } else if (hour >= 1 && hour <= 12) {
    hour = (hour % 12) + (currentPm ? 12 : 0)
  } else if (hour > 23) {
    return null
  }
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}
