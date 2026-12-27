import { and, eq, isNull } from 'drizzle-orm'
import { entries, journals } from '../db/schema.ts'

/**
 * Which journals an Entries view covers (list, calendar, map, media, details): the one named, or for
 * All Entries every journal that is neither archived nor hidden from it. Search and the Insights
 * numbers don't use this: hidden journals still count there. The query must join `journals`.
 */
export const journalScope = (journalId?: string, { includeArchived = false } = {}) =>
  journalId
    ? eq(entries.journalId, journalId)
    : and(
        eq(journals.hideFromAll, false),
        includeArchived ? undefined : isNull(journals.archivedAt),
      )
