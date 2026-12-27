import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { useMe } from '../auth/useAuth.ts'
import { EntryEditor } from '../components/editor/EntryEditor.tsx'
import { buttonVariants } from '../components/ui/button.tsx'
import { ApiError } from '../lib/api.ts'
import { fetchEntry } from '../lib/outbox.ts'
import { keys, useJournals } from '../lib/queries.ts'
import { useBrowseParams } from '../lib/useBrowseParams.ts'
import { LoadingState } from '../components/Spinner.tsx'
import { Page } from './Page.tsx'

const message =
  'mx-auto flex w-full max-w-(--content-w) flex-col items-start gap-4 px-4 pt-4 medium:px-8'

/**
 * The editor page, for a new entry (`/new`: blank, or with `?draft=` that kept draft, or `?prompt=`
 * a writing prompt) and for an existing one (`/entry/:id/edit`). One component for both on purpose:
 * a new entry's first Ctrl+S moves to its edit route, and because the router finds the same
 * component there (and the key stays the same) the editor carries on untouched: text, caret, undo
 * history and an open phone keyboard.
 */
export function EntryEditorPage() {
  const { id } = useParams()
  const me = useMe().data
  const journals = useJournals()
  const { base, journalId: browsing } = useBrowseParams()
  const params = useSearchParams()[0]
  const query = useQuery({
    queryKey: keys.entry(id ?? ''),
    queryFn: () => fetchEntry(id ?? ''),
    enabled: id !== undefined,
    retry: (n, e) => !(e instanceof ApiError && e.status === 404) && n < 2,
  })

  // The new entry being written: which one (`n`), and once it is saved, its id (`created`) and
  // whether its edit route was reached. Going to /new after that starts another.
  const [session, setSession] = useState({
    n: 0,
    created: null as { id: string; key: string } | null,
    moved: false,
  })
  if (session.created && !session.moved && id === session.created.id)
    setSession({ ...session, moved: true })
  if (session.moved && id === undefined)
    setSession({ n: session.n + 1, created: null, moved: false })

  if (id === undefined) {
    if (!journals.data || !me) return <Page title="New entry" />
    const active = journals.data.filter((j) => !j.archivedAt)
    // The journal being browsed (/j/:id/new), or one chosen from All Entries (`/new?j=`), which
    // writes there while the list stays on All Entries; else the default.
    const requested = browsing ?? params.get('j')
    const target =
      active.find((j) => j.id === requested) ?? active.find((j) => j.id === me.defaultJournalId)
    if (!target) {
      return (
        <Page title="New entry">
          <div className="flex flex-col items-start gap-3 rounded-lg bg-surface-container-low p-4">
            <p>You need an active journal before you can write.</p>
            <Link to="/journals" className={buttonVariants()}>
              Manage journals
            </Link>
          </div>
        </Page>
      )
    }
    const draftId = params.get('draft') ?? undefined
    // A kept draft wins over a prompt.
    const prompt = (!draftId && params.get('prompt')) || undefined
    const key = `new:${session.n}:${draftId ?? prompt ?? ''}`
    return (
      <EntryEditor
        key={key}
        userId={me.id}
        journals={active}
        source={{ kind: 'new', journalId: target.id, draftId, prompt }}
        onCreated={(created) => setSession((s) => ({ ...s, created: { id: created, key } }))}
      />
    )
  }

  if (query.isError) {
    const gone = query.error instanceof ApiError && query.error.status === 404
    return (
      <div className={message}>
        <p role="alert">{gone ? 'This entry doesn’t exist.' : 'Couldn’t load this entry.'}</p>
      </div>
    )
  }
  if (!query.data || !journals.data || !me) {
    return <LoadingState className="medium:px-8" />
  }

  // Entries in an archived journal are read-only, so they don't open here.
  const entry = query.data.entry
  const active = journals.data.filter((j) => !j.archivedAt)
  if (!active.some((j) => j.id === entry.journalId)) {
    return (
      <div className={message}>
        <p role="alert">This entry is in an archived journal, so it can’t be edited.</p>
        <Link to={`${base}/entry/${id}`} replace className={buttonVariants({ variant: 'tonal' })}>
          Back to the entry
        </Link>
      </div>
    )
  }
  return (
    <EntryEditor
      key={session.created?.id === id ? session.created.key : id}
      userId={me.id}
      journals={active}
      source={{ kind: 'edit', detail: query.data }}
    />
  )
}
