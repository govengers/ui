// The pages of a paper and what is marked on them: the types, where a mark lies, which one is under the
// pointer, and what connects a mark with the field beside the page. Places on a page are shares of it,
// 0 to 1 from its left upper corner, so they hold at every size.
import { ref, type Ref } from 'vue'
import { controlsIn } from '../../focus'

/** A4 at 96 dpi: the size of a page at 100%. */
export const a4 = { width: 794, height: 1123 } as const

export interface PageInfo {
  /** A picture of the page: a scan, a page a server has drawn. Without it the slot `page` draws it. */
  src?: string | undefined
  /** What is on the picture, for somebody who does not see it. */
  alt?: string | undefined
  /** At 100%, in CSS pixels; A4 upright without them. */
  width?: number | undefined
  height?: number | undefined
  /** In place of its number: "Annex 2". */
  label?: string | undefined
}

export interface Box { x: number; y: number; width: number; height: number }

export interface PageMark {
  id: string
  /** What stands there: "Amount". */
  label: string
  /** From 1. With `box` and `at`, and for one on a page that the slot draws only when it is `near`: then this page is drawn to find it, else all of them. */
  page?: number | undefined
  /** Where it is, on a picture. Without it: the element with `data-mark="<id>"` on a page that is drawn. */
  box?: Box | undefined
  /** A pin at one point: a note. */
  at?: { x: number; y: number } | undefined
  /** `quiet` shows only when it is lit; without it a highlighter lies over it. */
  quiet?: boolean | undefined
  /** In a pin; its number in the order of the notes without it. */
  sign?: string | undefined
  /** A note that is settled: its pin steps back. */
  done?: boolean | undefined
}

/** A mark with its place found. */
export interface PlacedMark { mark: PageMark; page: number; box: Box }

export const sizeOf = (page: PageInfo | undefined): { width: number; height: number } => ({ width: page?.width ?? a4.width, height: page?.height ?? (page?.width ? (page.width * a4.height) / a4.width : a4.height) })

/** The rectangle of an element as shares of the page around it. */
export function boxIn(page: DOMRect, inner: DOMRect): Box {
  return { x: (inner.left - page.left) / page.width, y: (inner.top - page.top) / page.height, width: inner.width / page.width, height: inner.height / page.height }
}

/**
 * The smallest one under a point: a line of a table lies inside the table. `slack` makes a thin one easier to
 * meet. `least`, for a finger: where it is on none, the nearest one that reaches it when each is at least this large.
 */
export function markAt<T extends { box: Box }>(marks: readonly T[], x: number, y: number, slack = 0.004, least?: { width: number; height: number }): T | undefined {
  const on = marks
    .filter(({ box }) => x >= box.x - slack && x <= box.x + box.width + slack && y >= box.y - slack && y <= box.y + box.height + slack)
    .sort((a, b) => a.box.width * a.box.height - b.box.width * b.box.height)[0]
  if (on || !least) return on
  const away = ({ box }: T): { across: number; down: number } => ({ across: Math.abs(x - box.x - box.width / 2), down: Math.abs(y - box.y - box.height / 2) })
  return marks
    .filter((mark) => away(mark).across <= Math.max(least.width, mark.box.width) / 2 && away(mark).down <= Math.max(least.height, mark.box.height) / 2)
    .sort((a, b) => away(a).down / least.height + away(a).across / least.width - away(b).down / least.height - away(b).across / least.width)[0]
}

/** The corner of a pin that stands on its point. The pin lies above and beside what it is about, and at the edges of the page it turns back into it. */
export const cornerOf = ({ x, y }: { x: number; y: number }): 'bottom-left' | 'bottom-right' | 'top-left' | 'top-right' => `${y < 0.05 ? 'top' : 'bottom'}-${x > 0.88 ? 'right' : 'left'}`

/** The time and the way of a move, from the tokens where the element stands; undefined for somebody who wants nothing to move. */
export function moveOf(element: Element): KeyframeAnimationOptions | undefined {
  const style = getComputedStyle(element)
  if (Number(style.getPropertyValue('--ui-motion')) === 0) return undefined
  const time = style.getPropertyValue('--ui-duration').trim()
  return { duration: parseFloat(time) * (time.endsWith('ms') ? 1 : 1000) || 0, easing: style.getPropertyValue('--ui-ease-out').trim() || 'ease-out' }
}

/** The page the eye is on: the last one whose upper edge has passed the upper third of the box. */
export function pageInView(tops: readonly number[], third: number): number {
  return Math.max(1, tops.filter((top) => top <= third).length)
}

/** What connects the marks on the page with what stands beside it: a field, a fact, a check. */
export interface MarkLink {
  /** The mark that is lit, from whichever side it was asked for. */
  lit: Ref<string | undefined>
  /** Counts the wishes to see it, so the same one can be asked for twice. */
  wish: Ref<{ id: string } | undefined>
  /**
   * For the element beside the page: `v-bind="link.of('amount')"` on the Field. Pointing at it lights the
   * place, the focus in it brings the place into sight; a press on the place puts the focus into it.
   */
  of: (id: string) => Record<string, unknown>
  /** Lights a place and brings it into sight: a "Show on page" beside a check. */
  show: (id: string) => void
  /** The pointer is on a place of the page; on none any more, what the focus holds is lit again. */
  point: (id: string | undefined) => void
  /** A press on a mark on the page: goes to what it belongs to. False when nothing does. */
  follow: (id: string) => boolean
}

/** How many there are on this page: two papers beside each other may both have a "total". */
let links = 0

export function useMarkLink(): MarkLink {
  const own = String(++links)
  const lit = ref<string>()
  const wish = ref<{ id: string }>()
  /** The focus holds the light: a pointer that passes takes it only for as long as it is there. */
  const held = ref<string>()
  const show = (id: string): void => {
    held.value = id
    lit.value = id
    wish.value = { id }
  }
  return {
    lit, wish, show,
    point: (id) => { lit.value = id ?? held.value },
    of: (id) => ({
      'data-mark-of': id,
      'data-mark-link': own,
      'data-lit': lit.value === id ? '' : undefined,
      // With Tab the fields go past under a pointer at rest, which asks for nothing. Safari tells of it as a move by nothing.
      onPointermove: (event: PointerEvent) => { if (event.pointerType !== 'touch' && !(event.movementX === 0 && event.movementY === 0)) lit.value = id },
      onPointerleave: () => { if (lit.value === id) lit.value = held.value },
      onFocusin: () => { if (held.value !== id || lit.value !== id) show(id) },
      onFocusout: (event: FocusEvent) => {
        if ((event.currentTarget as Element).contains(event.relatedTarget as Node | null)) return
        if (held.value === id) held.value = undefined
        if (lit.value === id) lit.value = undefined
      },
    }),
    follow(id) {
      const target = [...document.querySelectorAll<HTMLElement>('[data-mark-of]')].find(({ dataset }) => dataset['markOf'] === id && dataset['markLink'] === own)
      if (!target) return false
      held.value = id
      lit.value = id
      const control = controlsIn(target)[0]
      control?.focus({ preventScroll: true })
      ;(control ?? target).scrollIntoView({ block: 'nearest' })
      return true
    },
  }
}
