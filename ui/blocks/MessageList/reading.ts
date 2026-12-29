// Where the reader is in a list that grows (D98). At the end it goes along with what comes in. Away
// from the end the line being read keeps its place on the screen, whatever arrives, loads or changes
// its height above or below it. A row that was sent to the top is read from there: what follows it
// grows down and out of the box, and nobody is taken along. For any scrolling box: a conversation, a log.
import { onBeforeUnmount, ref, watch, type Ref } from 'vue'
import { glideTo, halt, onTheWay } from '../../scroll'

export interface ReadingOptions {
  /** The box that scrolls. */
  box: Ref<HTMLElement | null>
  /** The one element inside it that holds everything: its size is watched. */
  content: Ref<HTMLElement | null>
  /** The rows, in the order of the page: `box.getElementsByClassName(...)`. */
  rows: () => HTMLCollectionOf<Element> | undefined
  /** The element around `content`: it is made as high as a row that was sent to the top needs to stand there (`toTop`). */
  room?: Ref<HTMLElement | null> | undefined
  /** Something to press may stand at the end, as under an answer: tell of whatever is below, and not only of more than a screen. */
  whole?: (() => boolean) | undefined
  /** After something changed its size and the reader's place was put right. */
  settled?: (() => void) | undefined
}

/** The reader is at the end: at most `slack` (about a line) above it. */
export function nearEnd(scrollTop: number, scrollHeight: number, clientHeight: number, slack: number): boolean {
  return scrollHeight - clientHeight - scrollTop <= slack
}

/**
 * Whether the list still follows after a scroll from `previousTop`: on the way down within a line of
 * the end; on the way up never, so a step up of 1 px gets away at once.
 */
export function following(previousTop: number, scrollTop: number, scrollHeight: number, clientHeight: number, line: number): boolean {
  return scrollTop >= previousTop && nearEnd(scrollTop, scrollHeight, clientHeight, line)
}

const calm = (): boolean => getComputedStyle(document.documentElement).getPropertyValue('--ui-motion').trim() === '0'

/** The time in which the way to the end shrinks to a third, in ms: text that streams glides instead of jumping line by line. */
const glide = 70

/**
 * So long after the list grew the browser may still put the place back to where the end was before, in ms: Safari scrolls
 * in a thread of its own, which hears of the new height last.
 */
const redrawn = 150
/** So long after a wheel, a finger, a key or a press in the list a way up is the reader's, in ms. */
const meant = 1000

/** A row that was sent to the top keeps this share of the box at most; of a longer one the end stays in sight. */
const tallest = 0.4

export function useReading({ box, content, rows, room, whole, settled }: ReadingOptions) {
  /** The reader is at the end, so what comes in is seen. */
  const atEnd = ref(true)
  /** The end is out of sight: more than a screen below, or with `whole` more than a line. */
  const far = ref(false)
  let lastTop = 0
  /** How high everything was when the list last looked. */
  let lastHeight = 0
  let frame = 0
  let stepped = 0
  /** A finger is on the list: its place is the finger's. */
  let touched = false
  let settledAt = Number.NEGATIVE_INFINITY
  let movedAt = Number.NEGATIVE_INFINITY
  /** The row that stands at the top while what follows it grows into the room below. */
  let top: Element | null = null
  /** The reader is where that row put them. Their own first step ends it. */
  let sent = false
  /** What stands at the upper edge, the innermost element first, each with its place in the list. */
  let line: { element: Element; at: number }[] = []
  /** As high as everything has to be for the reader to keep their place, when what they pressed got shorter at the end. */
  let kept = 0

  function lineHeight(element: HTMLElement): number {
    const style = getComputedStyle(element)
    return Number.parseFloat(style.lineHeight) || Number.parseFloat(style.fontSize) || 0
  }

  /** Where something stands in the list, in px from its beginning, however far it is scrolled. */
  const placeOf = (element: HTMLElement, part: Element): number => part.getBoundingClientRect().top - element.getBoundingClientRect().top - element.clientTop + element.scrollTop

  /** The row at the upper edge and the innermost part of it that reaches over the edge, as browsers with scroll anchoring choose it. */
  function remember(): void {
    const element = box.value
    const found = rows()
    if (!element || !found || found.length === 0) return void (line = [])
    const edge = element.getBoundingClientRect().top + element.clientTop
    let low = 0
    let high = found.length - 1
    while (low < high) {
      const middle = (low + high) >> 1
      if (found[middle]!.getBoundingClientRect().bottom > edge) high = middle
      else low = middle + 1
    }
    line = []
    for (let node: Element | undefined = found[low]; node;) {
      line.unshift({ element: node, at: placeOf(element, node) })
      if (node.getBoundingClientRect().top >= edge) break
      node = [...node.children].find((child) => {
        const rect = child.getBoundingClientRect()
        return rect.height > 0 && rect.bottom > edge && !['absolute', 'sticky', 'fixed'].includes(getComputedStyle(child).position)
      })
    }
    // The next row stands in when this one is taken away.
    const next = found[low + 1]
    if (next) line.push({ element: next, at: placeOf(element, next) })
  }

  /** Where the box has to stand for the remembered line to be where it was: something above it came, went or has another height. */
  function held(element: HTMLElement): number | undefined {
    const mark = line.find((candidate) => candidate.element.isConnected)
    return mark && lastTop + placeOf(element, mark.element) - mark.at
  }

  /** Puts the remembered line back where it stood. */
  function hold(): void {
    const element = box.value
    const place = element ? held(element) : undefined
    if (!element || place === undefined) return remember()
    if (Math.abs(place - element.scrollTop) >= 0.5) element.scrollTop = place
    lastTop = element.scrollTop
  }

  /**
   * The same at the end. What was pressed there and got shorter, a question that is answered, a list that was folded, gives
   * way under itself: the room it leaves stays below, until something comes into it or the reader goes up.
   */
  function holdEnd(element: HTMLElement): void {
    const stood = held(element)
    const place = stood ?? lastTop
    const before = kept
    leaveRoom()
    const short = place - (element.scrollHeight - element.clientHeight)
    // More than half of what is seen is no gap any more: then the end comes to them.
    if (stood !== undefined && short > 0.5 && short < element.clientHeight / 2 && (before > 0 || performance.now() - movedAt < meant)) {
      kept = place + element.clientHeight
      makeRoom()
    }
    if (Math.abs(place - element.scrollTop) >= 0.5) element.scrollTop = place
    lastTop = element.scrollTop
  }

  function measure(element: HTMLElement): void {
    far.value = !atEnd.value && !nearEnd(element.scrollTop, element.scrollHeight, element.clientHeight, whole?.() ? lineHeight(element) : element.clientHeight)
    lastHeight = element.scrollHeight
  }

  /**
   * The list became shorter than the reader's place, and the browser moved them up to its end. Often it is only for
   * a moment, between a line that went and the text that comes for it: once there is room again they are back.
   */
  function stay(element: HTMLElement): void {
    element.scrollTop = lastTop
    lastTop = element.scrollTop
    measure(element)
  }

  /** Answers whether the reader scrolled. */
  function onScroll(): boolean {
    const element = box.value
    if (!element) return false
    const by = element.scrollTop - lastTop
    scrolled(element, by)
    return by !== 0
  }

  function scrolled(element: HTMLElement, by: number): void {
    // Our own step, or one that is known already: the reader did nothing.
    if (by === 0) return measure(element)
    if (atEnd.value && by < 0) {
      const time = performance.now()
      if (time - settledAt < redrawn && time - movedAt > meant && -by < element.clientHeight / 2) return stay(element)
      if (nearEnd(element.scrollTop, element.scrollHeight, element.clientHeight, 0.5)) {
        holdEnd(element)
        return measure(element)
      }
      // Something at the end got shorter (a question gave way to its answer) and the browser moved the place up with it.
      if (element.scrollHeight < lastHeight) {
        lastTop = element.scrollTop
        return measure(element)
      }
    }
    const went = atEnd.value
    atEnd.value = following(lastTop, element.scrollTop, element.scrollHeight, element.clientHeight, lineHeight(element))
      // Still on the way down to the end.
      || (frame !== 0 && by > 0)
      // The list became shorter or its box higher: what is left ends where the reader is.
      || nearEnd(element.scrollTop, element.scrollHeight, element.clientHeight, 0.5)
    sent = false
    lastTop = element.scrollTop
    measure(element)
    if (atEnd.value) return
    stop()
    giveRoom(element)
    // Something may have grown since the last frame: only what the reader scrolled moves the line.
    if (!went) hold()
    remember()
  }

  function stop(): void {
    cancelAnimationFrame(frame)
    frame = 0
    halt(box.value)
  }

  /** To the end: at once, as for opening and Jump to latest, or up to a screen in a glide (`along`), for what one has just sent. */
  function toEnd(glides = false): void {
    sent = false
    leaveRoom()
    if (!glides) return arrive()
    halt(box.value)
    atEnd.value = true
    // The room that was kept may have gone, and the browser moved the place up with it: that was no reader.
    if (box.value) lastTop = box.value.scrollTop
    along()
  }

  /** Where the list goes by itself: to the end, or no further than the row that was sent to the top. */
  function goal(element: HTMLElement): number {
    const end = element.scrollHeight - element.clientHeight
    return sent && top?.isConnected ? Math.min(end, element.scrollTop + standsAt(element, top)) : end
  }

  function arrive(): void {
    stop()
    atEnd.value = true
    far.value = false
    const element = box.value
    if (!element) return
    element.scrollTop = goal(element)
    // A frame fires one scroll event: a reader's step up in the same frame has to be compared with this place.
    lastTop = element.scrollTop
    lastHeight = element.scrollHeight
    // More than the box holds already: the rest is below, and this line is held from now on.
    if (!nearEnd(lastTop, lastHeight, element.clientHeight, 1)) {
      atEnd.value = false
      measure(element)
    }
    remember()
  }

  /** Down to there in a glide that takes up whatever is added meanwhile. */
  function along(): void {
    const element = box.value
    if (!element || frame !== 0) return
    halt(element)
    // More than a screen at once is no longer a movement anybody can follow with the eye.
    if (calm() || goal(element) - element.scrollTop > element.clientHeight) return arrive()
    stepped = performance.now()
    frame = requestAnimationFrame(step)
  }

  function step(time: number): void {
    frame = 0
    const element = box.value
    if (!element || !atEnd.value) return
    // The reader went up in this very frame, before its scroll event.
    if (element.scrollTop < lastTop - 1) return void onScroll()
    const left = goal(element) - element.scrollTop
    if (left <= 1) return arrive()
    if (!touched) {
      element.scrollTop += Math.max(1, left * (1 - Math.exp((stepped - time) / glide)))
      lastTop = element.scrollTop
    }
    stepped = time
    frame = requestAnimationFrame(step)
  }

  /** How far the box has to go for a row to stand at its top; of one that is too long the end stays in sight. */
  function standsAt(element: HTMLElement, row: Element): number {
    const rect = row.getBoundingClientRect()
    return rect.top - element.getBoundingClientRect().top - element.clientTop + Math.max(0, rect.height - element.clientHeight * tallest)
  }

  /**
   * The list is at least as high as the row at the top needs to stand there. What follows it grows into that height, and
   * what gets shorter for a moment while it is drawn anew takes nothing away: the browser has no reason to move anybody.
   */
  function makeRoom(): void {
    const element = box.value
    const spare = room?.value
    if (!element || !spare || !content.value) return
    const least = Math.floor(Math.max(kept, top?.isConnected ? element.scrollTop + standsAt(element, top) + element.clientHeight : 0))
    spare.style.minHeight = least > 0 ? `${least}px` : ''
  }

  function leaveRoom(): void {
    kept = 0
    makeRoom()
  }

  /** The room below goes as they go up. */
  function giveRoom(element: HTMLElement): void {
    if (kept <= lastTop + element.clientHeight) return
    kept = lastTop + element.clientHeight
    makeRoom()
  }

  /** Sends a row to the top: the question, under which the answer grows without moving anything. */
  function toTop(row: Element | null): void {
    top = row
    sent = true
    leaveRoom()
    atEnd.value = true
    // What stood at the end may have gone with the question, and the browser moved the place up with it: that was no reader.
    if (box.value) lastTop = box.value.scrollTop
    along()
  }

  /** Something in the list, or the list itself, has another size. Runs before the browser paints it. */
  function settle(): void {
    const element = box.value
    if (!element) return
    settledAt = performance.now()
    if (atEnd.value) holdEnd(element)
    else {
      makeRoom()
      hold()
      remember()
      // What is left is no longer than the box: the end came to the reader.
      if (!onTheWay(element) && nearEnd(element.scrollTop, element.scrollHeight, element.clientHeight, 1)) atEnd.value = true
      return measure(element)
    }
    if (goal(element) - element.scrollTop <= 1) arrive()
    else along()
    measure(element)
  }

  function onTouch(event: TouchEvent): void {
    touched = event.type === 'touchstart'
  }
  function onMove(): void {
    movedAt = performance.now()
  }

  let size = 0
  watch([box, content], ([element, inner], _, onCleanup) => {
    if (!element || !inner) return
    const observer = new ResizeObserver(() => {
      // The box itself changed (a longer draft, the keyboard): the end stays in sight without a movement.
      const resized = element.clientHeight !== size
      size = element.clientHeight
      if (resized && atEnd.value) {
        leaveRoom()
        arrive()
      } else settle()
      settled?.()
    })
    size = element.clientHeight
    observer.observe(element)
    observer.observe(inner)
    for (const type of ['touchstart', 'touchend', 'touchcancel'] as const) element.addEventListener(type, onTouch, { passive: true })
    for (const type of ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const) element.addEventListener(type, onMove, { passive: true })
    onCleanup(() => {
      observer.disconnect()
      stop()
      for (const type of ['touchstart', 'touchend', 'touchcancel'] as const) element.removeEventListener(type, onTouch)
      for (const type of ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const) element.removeEventListener(type, onMove)
    })
  }, { flush: 'post', immediate: true })
  onBeforeUnmount(stop)

  /** Puts a row so many px below the upper edge of the box, a fifth of it without a number; the list stays there. `glides`: up to a screen. */
  function toRow(row: Element, { below, glides = false }: { below?: number | undefined; glides?: boolean } = {}): void {
    const element = box.value
    if (!element) return
    stop()
    sent = false
    if (!glides) leaveRoom()
    const lower = below ?? element.clientHeight * 0.2
    const top = (): number => Math.max(0, Math.min(placeOf(element, row) - lower, element.scrollHeight - element.clientHeight))
    // On the way nobody is at the end, or the next thing that changes would take the list back there.
    atEnd.value = false
    glideTo(element, () => ({ top: top() }), {
      glides: glides && Math.abs(top() - element.scrollTop) <= element.clientHeight,
      step: (there) => {
        lastTop = element.scrollTop
        giveRoom(element)
        atEnd.value = there && nearEnd(lastTop, element.scrollHeight, element.clientHeight, 1)
        measure(element)
        remember()
      },
    })
  }

  return { atEnd, far, onScroll, toEnd, toRow, toTop, settle }
}
