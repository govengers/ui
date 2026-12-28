// The toast queue. Call toast() from anywhere; the Toast host, mounted once in the application's frame,
// shows the newest three and says how many wait. Nothing is lost: what waits keeps its time and comes
// back when there is room. The same thing said again stands there once, and a thing that has more to say
// (an export that is ready now) says it in its own place.
import { shallowReactive } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

export type ToastVariant = 'neutral' | 'success' | 'warning' | 'danger'

export interface ToastOptions {
  /** What happened, with the name of the thing: "Invoice 2026-0042 sent". */
  message: string
  /** A second line: the reason, the part that did not work. */
  detail?: string | undefined
  variant?: ToastVariant | undefined
  /** It still goes on: a turning mark, and it stays until a toast with the same `key` says how it ended. */
  busy?: boolean | undefined
  /** One thing, one toast: the next one with this key takes the place of the last. */
  key?: string | undefined
  /** Milliseconds on screen. By default as long as it takes to read, 5000 at least; busy, a warning, an error or one with an action stays until closed. */
  duration?: number | undefined
  /** Words of the message that lead somewhere: the folder it was filed in. */
  link?: { text: string; to: RouteLocationRaw } | undefined
  /** One follow-up, e.g. Undo. Running it closes the toast. */
  action?: { label: string; run: () => void } | undefined
}

export interface ToastItem {
  id: number
  key: string | undefined
  message: string
  detail: string | undefined
  variant: ToastVariant
  busy: boolean
  link: ToastOptions['link']
  action: ToastOptions['action']
  /** Milliseconds left; the host counts it down while the toast is on the screen and not paused. */
  remaining: number
  /** Said this often. */
  times: number
  /** It took the place of another one: what it says now comes in, the toast itself stands. */
  again: boolean
  /** When it began to say this: the clock of `performance.now()`. */
  since: number
  /** Grows with every toast(), also when it takes the place of an older one: the highest is the newest. */
  turn: number
}

/** Toasts on the screen at once; the others wait. */
export const visibleToasts = 3

/** The queue in the order of the screen, the newest last. Shallow: the countdown on `remaining` renders nothing. */
export const toasts = shallowReactive<ToastItem[]>([])

/** The mounted hosts; the last one shows the queue. */
export const hosts = shallowReactive<symbol[]>([])

let lastId = 0
let lastTurn = 0

/** A line of 70 characters needs its five seconds, a longer one more. */
const perCharacter = 70

export function toastItem(options: ToastOptions, id: number): ToastItem {
  const { message, detail, variant = 'neutral', busy = false, link, action, duration } = options
  // What has to be answered or read must not run away (WCAG 2.2 SC 2.2.1).
  const stays = busy || action !== undefined || variant === 'danger' || variant === 'warning'
  const remaining = duration ?? (stays ? Infinity : Math.max(5000, perCharacter * `${message}${detail ?? ''}`.length))
  // Said twice it is one toast. One with an action is not: each Undo takes back something else.
  const key = options.key ?? (action ? undefined : [variant, message, detail].join('\n'))
  return { id, key, message, detail, variant, busy, link, action, remaining, times: 1, again: false, since: performance.now(), turn: 0 }
}

/** Queues a toast and returns its id for dismiss(). */
export function toast(options: ToastOptions): number {
  const item = toastItem(options, 0)
  item.turn = ++lastTurn
  const at = item.key === undefined ? -1 : toasts.findIndex(({ key }) => key === item.key)
  const before = toasts[at]
  if (before) {
    item.id = before.id
    item.again = true
    if (options.key === undefined) item.times = before.times + 1
    toasts.splice(at, 1, item)
  } else {
    item.id = ++lastId
    toasts.push(item)
  }
  return item.id
}

export function dismiss(id: number): void {
  const index = toasts.findIndex(item => item.id === id)
  if (index >= 0) toasts.splice(index, 1)
}

/**
 * Which of them are on the screen: always the newest, because it answers what the person did just now,
 * then errors, then the others by age. In the order of the queue.
 */
export function onScreen(items: readonly ToastItem[], room = visibleToasts): readonly ToastItem[] {
  if (items.length <= room) return items
  const newest = items.reduce((one, other) => (other.turn > one.turn ? other : one))
  const rank = (item: ToastItem): number => (item === newest ? 2 : item.variant === 'danger' ? 1 : 0)
  const chosen = [...items].sort((a, b) => rank(b) - rank(a) || b.turn - a.turn).slice(0, room)
  return items.filter(item => chosen.includes(item))
}
