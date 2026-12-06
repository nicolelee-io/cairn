import type { WeekStart } from '@cairn/shared'
import { useMe } from '../auth/useAuth.ts'

/** The account's first day of the week, for `monthGrid` (Sunday until `me` has loaded). */
export function useWeekStart(): WeekStart {
  return useMe().data?.weekStart ?? 'sunday'
}
