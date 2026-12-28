// swipe: something a finger can push away, a sheet down, a toast to the side. It follows the finger,
// gives only a little against the way it can go, and when let go it leaves or comes back. Never the only
// way: what leaves with a swipe leaves with a button, too (WCAG 2.5.7).

export type Way = 'left' | 'right' | 'up' | 'down'

/** The finger moved this far before it is a swipe and no tap, in px. */
const slop = 8
/** Let go past this share of its size it leaves, or at this speed in px per ms. */
const enough = { share: 0.3, speed: 0.5 }
const opposite: Readonly<Record<Way, Way>> = { left: 'right', right: 'left', up: 'down', down: 'up' }

/**
 * Call it on `pointerdown`. `element` goes along with the finger; while it does it carries
 * `data-swiping` and a `translate` of its own. `away` is called with the way it was pushed; both are
 * taken off in the same moment, so the transition of the element takes over from where the finger was.
 */
export function swipe(event: PointerEvent, element: HTMLElement, ways: readonly Way[], away: (way: Way) => void): void {
  if (event.button !== 0 || !event.isPrimary || ways.length === 0) return
  const { pointerId, clientX, clientY } = event
  let way: Way | undefined
  let by = 0
  /** Where it was in the last tenth of a second: how fast it goes when it is let go. */
  let trail: { at: number; by: number }[] = []

  const along = ({ clientX: x, clientY: y }: PointerEvent): Record<Way, number> => ({ right: x - clientX, left: clientX - x, down: y - clientY, up: clientY - y })

  function move(now: PointerEvent): void {
    if (now.pointerId !== pointerId) return
    const went = along(now)
    if (!way) {
      const first = (Object.keys(went) as Way[]).reduce((most, other) => (went[other] > went[most] ? other : most))
      if (went[first] < slop) return
      // Another way than it can go: the page scrolls, or a text is selected.
      if (!ways.includes(first)) return end()
      way = first
      element.setPointerCapture?.(pointerId)
      element.dataset['swiping'] = ''
      element.style.transition = 'none'
    }
    if (went[way] < 0 && ways.includes(opposite[way])) way = opposite[way]
    by = went[way] > 0 ? Math.max(0, went[way] - slop) : went[way] / 8
    trail = [...trail.filter(({ at }) => now.timeStamp - at < 100), { at: now.timeStamp, by }]
    const px = way === 'left' || way === 'up' ? -by : by
    element.style.translate = way === 'left' || way === 'right' ? `${px}px 0` : `0 ${px}px`
  }

  function up(now: PointerEvent): void {
    if (now.pointerId !== pointerId) return
    const recent = trail.filter(({ at }) => now.timeStamp - at < 100)
    // A quick flick can be a single step: then from where it began.
    const first = recent.length > 1 ? recent[0]! : { at: event.timeStamp, by: 0 }
    const speed = recent.length > 0 ? (by - first.by) / Math.max(1, now.timeStamp - first.at) : 0
    const size = way === 'left' || way === 'right' ? element.offsetWidth : element.offsetHeight
    const leaves = way !== undefined && by > 0 && (by > size * enough.share || speed > enough.speed)
    // A mouse sends a click after it, on whatever it was let go over.
    if (way) {
      const swallow = (click: Event): void => { click.preventDefault(); click.stopPropagation() }
      window.addEventListener('click', swallow, { capture: true, once: true })
      setTimeout(() => window.removeEventListener('click', swallow, true))
    }
    const gone = way
    end()
    if (leaves) away(gone!)
  }

  function cancel(now: PointerEvent): void {
    if (now.pointerId === pointerId) end()
  }

  function end(): void {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', cancel)
    if (!way) return
    way = undefined
    delete element.dataset['swiping']
    element.style.removeProperty('transition')
    element.style.removeProperty('translate')
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', cancel)
}
