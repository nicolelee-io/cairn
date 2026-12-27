import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { cn } from '../../lib/cn.ts'
import { parseTypedTime } from '../../lib/typedTime.ts'
import { useMediaQuery } from '../../lib/useMediaQuery.ts'
import { Icon } from '../Icon.tsx'

const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1))
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'))
const MERIDIEM = ['AM', 'PM']

/** Height of one row of a wheel, in px; the wheel shows five, the middle one is the value. */
const ROW = 40
const VISIBLE = 5
/** Space above the first row and below the last, so either end can sit in the middle. */
const PAD = ROW * Math.floor(VISIBLE / 2)
/** How long a wheel must be still before the row in the middle becomes the value. */
const SETTLE_MS = 100
// Wheel pixels per row for a touchpad; a mouse notch (about 50-120px) is always exactly one row.
const WHEEL_PX = 40

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * A themed time picker: a field showing the time, opening hour, minute and AM/PM wheels beneath it
 * (the browser's own picker can't be styled). Whatever sits in the band across the middle is the
 * value: scrolling (or dragging with a mouse) settles on a row, and tapping a row scrolls it there.
 * With a mouse the field also takes a typed time (`parseTypedTime`), applied on Enter or blur; on a
 * touch screen it is a button, so a tap opens the wheels without raising the keyboard. Values are
 * 24-hour 'HH:mm'.
 */
export function TimeField({
  value,
  onChange,
  disabled,
  trailing,
}: {
  value: string
  onChange: (time: string) => void
  disabled?: boolean
  /** Sits beside the field (the All day switch); the picker still opens at full width below. */
  trailing?: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const [h24, minute] = value.split(':').map(Number) as [number, number]
  const pm = h24 >= 12
  const h12 = h24 % 12 || 12
  const pick = (h: number, m: number, isPm: boolean) =>
    onChange(
      `${String(((h % 12) + (isPm ? 12 : 0)) % 24).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
    )

  const shown = `${h12}:${String(minute).padStart(2, '0')} ${pm ? 'PM' : 'AM'}`
  const touch = useMediaQuery('(pointer: coarse)')
  // What is being typed, or null while the field just shows the value.
  const [typed, setTyped] = useState<string | null>(null)
  const commitTyped = () => {
    if (typed === null) return
    const time = parseTypedTime(typed, pm)
    if (time && time !== value) onChange(time)
    setTyped(null) // an unreadable time puts the old one back
  }

  const panel = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  // Opened with Enter or Space (a click with no pointer): focus moves into the first wheel.
  const byKey = useRef(false)
  useEffect(() => {
    if (open && byKey.current)
      panel.current?.querySelector<HTMLElement>('[role="spinbutton"]')?.focus()
  }, [open])

  // Esc closes just the panel, not the dialog around it; Left/Right hop between the wheels.
  const onPanelKey = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      setOpen(false)
      trigger.current?.focus()
      return
    }
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    const wheels = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="spinbutton"]')]
    const to = wheels[wheels.indexOf(e.target as HTMLElement) + (e.key === 'ArrowLeft' ? -1 : 1)]
    if (!to) return
    e.preventDefault()
    to.focus()
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-end gap-4">
        {touch ? (
          <button
            ref={trigger}
            type="button"
            disabled={disabled}
            aria-expanded={open && !disabled}
            onClick={(e) => {
              byKey.current = e.detail === 0
              setOpen((o) => !o)
            }}
            className="state-layer flex h-14 min-w-0 flex-1 cursor-pointer items-center justify-between rounded-sm border border-input px-4 text-base disabled:pointer-events-none disabled:opacity-40"
          >
            {shown}
            <Icon name="schedule" className="size-5 text-on-surface-variant" />
          </button>
        ) : (
          <div
            className={cn(
              'flex h-14 min-w-0 flex-1 items-center rounded-sm border border-input focus-within:border-primary focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-primary',
              disabled && 'pointer-events-none opacity-40',
            )}
          >
            <input
              aria-label="Time"
              disabled={disabled}
              value={typed ?? shown}
              autoComplete="off"
              spellCheck={false}
              onFocus={(e) => {
                setTyped(shown)
                e.currentTarget.select()
              }}
              onChange={(e) => setTyped(e.target.value)}
              onBlur={commitTyped}
              onClick={() => setOpen(true)}
              onKeyDown={(e) => {
                // The dialog sits in the editor's form: Enter must never submit it.
                if (e.key === 'Enter') {
                  e.preventDefault()
                  commitTyped()
                  const el = e.currentTarget
                  requestAnimationFrame(() => el.select())
                } else if (e.key === 'Escape' && typed !== null && typed !== shown) {
                  e.preventDefault()
                  e.stopPropagation() // undo the typing, keep the dialog
                  setTyped(shown)
                }
              }}
              className="h-full min-w-0 flex-1 bg-transparent px-4 text-base outline-none"
            />
            <button
              ref={trigger}
              type="button"
              disabled={disabled}
              aria-label="Time wheels"
              aria-expanded={open && !disabled}
              onClick={(e) => {
                byKey.current = e.detail === 0
                setOpen((o) => !o)
              }}
              className="state-layer mr-2 grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-on-surface-variant"
            >
              <Icon name="schedule" className="size-5" />
            </button>
          </div>
        )}
        {trailing}
      </div>
      {open && !disabled && (
        <div
          ref={panel}
          role="group"
          aria-label="Pick a time"
          onKeyDown={onPanelKey}
          className="relative grid grid-cols-[1fr_1fr_auto] gap-2 rounded-lg border border-outline-variant px-2"
        >
          {/* The band: whatever sits in it is the value. Behind the wheels, across all three. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-1 rounded-full bg-secondary-container"
            style={{ top: PAD, height: ROW }}
          />
          <Wheel
            label="Hour"
            items={HOURS}
            index={h12 - 1}
            onPick={(i) => pick(i + 1, minute, pm)}
          />
          <Wheel
            label="Minute"
            items={MINUTES}
            index={minute}
            step={5}
            onPick={(i) => pick(h12, i, pm)}
          />
          <Wheel
            label="AM or PM"
            items={MERIDIEM}
            index={pm ? 1 : 0}
            onPick={(i) => pick(h12, minute, i === 1)}
            narrow
          />
        </div>
      )}
    </div>
  )
}

/**
 * One wheel: a column that snaps a row into the middle band. The row there when it stops moving is
 * the value (`onPick`), so a scroll and a tap (which scrolls the row there) end the same way. For
 * assistive tech and the keyboard it is a spin button: Up/Down step, PageUp/PageDown step by
 * `step`, Home/End go to the ends; it never wraps.
 */
function Wheel({
  label,
  items,
  index,
  onPick,
  step = 1,
  narrow,
}: {
  label: string
  items: string[]
  index: number
  onPick: (index: number) => void
  step?: number
  narrow?: boolean
}) {
  const box = useRef<HTMLDivElement>(null)
  // The row in the band right now, while it moves; `index` only changes once it settles.
  const [live, setLive] = useState(index)
  // The pending settle: its timer, then the frame it waits for (see settleSoon).
  const settle = useRef({ timer: 0, frame: 0 })
  const cancelSettle = () => {
    window.clearTimeout(settle.current.timer)
    cancelAnimationFrame(settle.current.frame)
  }
  // The latest handler: a wheel that settles after another one's change must not write back the
  // other's old value, which an older render's closure would still hold.
  const pickRef = useRef(onPick)
  useEffect(() => {
    pickRef.current = onPick
  })
  const indexRef = useRef(index)
  useEffect(() => {
    indexRef.current = index
  }, [index])

  // The row the wheel was sent to, while it is rolling there; null when it is still, or in the
  // user's hand. It settles nowhere else (see settleSoon).
  const target = useRef<number | null>(null)
  const scrollToRow = (el: HTMLDivElement, row: number) =>
    el.scrollTo({ top: row * ROW, behavior: reducedMotion() ? 'auto' : 'smooth' })

  const rowAt = (top: number) => Math.min(items.length - 1, Math.max(0, Math.round(top / ROW)))

  useEffect(() => cancelSettle, [])

  const onScroll = () => {
    const el = box.current
    if (!el) return
    setLive(rowAt(el.scrollTop))
    // Arrived: from here on it is an ordinary wheel, free to be scrolled away again.
    if (target.current !== null && Math.abs(el.scrollTop - target.current * ROW) < 1)
      target.current = null
    settleSoon(el)
  }
  // Once the wheel has been still a moment, the row in the band becomes the value. "Still" can be a
  // page that hangs while the wheel rolls, with some row just passing: a wheel that was sent
  // somewhere goes on to its target, and one flung by a finger gets two frames to move again (its
  // scroll event starts the wait over).
  const settleSoon = (el: HTMLDivElement) => {
    cancelSettle()
    const settled = () => {
      if (drag.current) return // a held mouse drag settles when it is let go
      const at = rowAt(el.scrollTop)
      if (target.current !== null && at !== target.current) {
        scrollToRow(el, target.current)
        settleSoon(el)
        return
      }
      target.current = null
      if (at !== indexRef.current) pickRef.current(at)
    }
    const nextFrame = (then: () => void) => {
      settle.current.frame = requestAnimationFrame(then)
    }
    settle.current.timer = window.setTimeout(() => nextFrame(() => nextFrame(settled)), SETTLE_MS)
  }

  const rollTo = (el: HTMLDivElement, row: number) => {
    target.current = row
    scrollToRow(el, row)
    settleSoon(el) // a wheel already on the row doesn't scroll, so no scroll event follows
  }

  // Opening puts the value in the band at once; a change from outside (Set to now) rolls there.
  const placed = useRef(false)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    setLive(index)
    if (!placed.current) {
      placed.current = true
      el.scrollTo({ top: index * ROW })
      return
    }
    // Passing the row isn't being there: a wheel on its way elsewhere is sent back.
    if (rowAt(el.scrollTop) === index && (target.current ?? index) === index) return
    rollTo(el, index)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- both only read refs and `items.length`
  }, [index])
  // A mouse can't fling a scroller the way a finger can, so a drag scrolls it by hand. Snapping is
  // off while it moves (or each step would snap back) and the nearest row rolls in on release.
  // The pointer is captured only once it has moved, so a plain click still reaches its row.
  const drag = useRef<{ y: number; top: number; moved: boolean } | null>(null)
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    target.current = null // the user has hold of it now
    if (e.pointerType !== 'mouse' || e.button !== 0) return
    drag.current = { y: e.clientY, top: e.currentTarget.scrollTop, moved: false }
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    const dy = e.clientY - d.y
    if (!d.moved) {
      if (Math.abs(dy) < 4) return
      d.moved = true
      e.currentTarget.setPointerCapture(e.pointerId)
      e.currentTarget.style.scrollSnapType = 'none'
    }
    e.currentTarget.scrollTop = d.top - dy
  }
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    drag.current = null
    if (!d?.moved) return
    const el = e.currentTarget
    el.style.scrollSnapType = ''
    rollTo(el, rowAt(el.scrollTop))
  }

  // A mouse wheel notch scrolls about 100px natively, two or three rows at once. Each notch moves
  // one row instead; a touchpad's stream of small deltas moves one row per WHEEL_PX. React's
  // onWheel is passive, so this listens natively to be allowed to preventDefault.
  useEffect(() => {
    const el = box.current
    if (!el) return
    let acc = 0
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return // zoom, or a sideways swipe
      e.preventDefault()
      let steps: number
      if (e.deltaMode !== WheelEvent.DOM_DELTA_PIXEL) {
        steps = Math.sign(e.deltaY)
      } else {
        // A new direction starts afresh, so reversing never needs to unwind the old one first.
        if (Math.sign(e.deltaY) !== Math.sign(acc)) acc = 0
        acc += e.deltaY
        steps = Math.trunc(acc / WHEEL_PX)
        if (steps === 0) return
        // One notch is one row: what a notch carries past the threshold is dropped.
        steps = Math.sign(steps)
        acc = 0
      }
      const from = target.current ?? rowAt(el.scrollTop)
      rollTo(el, Math.min(items.length - 1, Math.max(0, from + steps)))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- rowAt and rollTo read refs and `items.length`
  }, [items.length])

  const roll = (to: number) => {
    const at = Math.min(items.length - 1, Math.max(0, to))
    if (at !== index) onPick(at)
  }
  const onKey = (e: KeyboardEvent<HTMLElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
    const to = {
      ArrowUp: index + 1,
      ArrowDown: index - 1,
      PageUp: index + step,
      PageDown: index - step,
      Home: 0,
      End: items.length - 1,
    }[e.key]
    if (to === undefined) return
    e.preventDefault()
    roll(to)
  }

  return (
    // The focus ring goes on this wrapper: the fade mask on the wheel would hide its own.
    <div
      className={cn(
        'rounded-lg has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary',
        narrow && 'w-16',
      )}
    >
      <div
        ref={box}
        role="spinbutton"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={items.length - 1}
        aria-valuenow={index}
        aria-valuetext={items[index]}
        onScroll={onScroll}
        onKeyDown={onKey}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className={cn(
          'relative snap-y snap-mandatory overflow-y-auto overscroll-contain [scrollbar-width:none] outline-none select-none',
          // The rows fade out towards the top and bottom, like a dial.
          '[mask-image:linear-gradient(transparent,black_35%,black_65%,transparent)]',
        )}
        style={{ height: ROW * VISIBLE, paddingBlock: PAD }}
      >
        {items.map((text, i) => (
          <div
            key={text}
            aria-hidden="true"
            onClick={() => box.current && rollTo(box.current, i)}
            className={cn(
              'grid shrink-0 cursor-pointer snap-center place-items-center text-base tabular-nums',
              i === live ? 'font-medium text-on-secondary-container' : 'text-on-surface-variant',
            )}
            style={{ height: ROW }}
          >
            {text}
          </div>
        ))}
      </div>
    </div>
  )
}
