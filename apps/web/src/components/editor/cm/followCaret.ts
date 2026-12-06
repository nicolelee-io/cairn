import { EditorState, Transaction, type Extension } from '@codemirror/state'
import { EditorView, ViewPlugin } from '@codemirror/view'

const reveal = (head: number) => EditorView.scrollIntoView(head, { y: 'nearest' })

/**
 * Keeps the caret on screen in two cases CodeMirror leaves alone (it only scrolls for typing and
 * for its own keys):
 * - A caret moved by the keyboard itself (Gboard's space-bar slide) reaches CodeMirror as a bare
 *   DOM selection change, userEvent `select`; a tap is `select.pointer` and is left where it is.
 * - The screen getting shorter under a focused editor (the phone keyboard opening, through
 *   `interactive-widget=resizes-content` or iOS's visual viewport) can cover the caret.
 * Both respect `scrollMargins`, so the caret also clears the toolbar.
 */
export const followCaret: Extension = [
  EditorState.transactionExtender.of((tr) =>
    tr.selection &&
    !tr.docChanged &&
    !tr.scrollIntoView &&
    tr.annotation(Transaction.userEvent) === 'select'
      ? { effects: reveal(tr.selection.main.head) }
      : null,
  ),
  ViewPlugin.define((view) => {
    const vv = window.visualViewport
    const height = () => vv?.height ?? window.innerHeight
    let last = height()
    const onResize = () => {
      const now = height()
      const shorter = now < last - 1
      last = now
      // Measure after the layout has settled, then bring the caret back into view.
      if (!shorter || !view.hasFocus) return
      requestAnimationFrame(() => {
        if (view.dom.isConnected) view.dispatch({ effects: reveal(view.state.selection.main.head) })
      })
    }
    const target = vv ?? window
    target.addEventListener('resize', onResize)
    return { destroy: () => target.removeEventListener('resize', onResize) }
  }),
]
