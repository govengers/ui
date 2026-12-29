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
 * `data-swiping`, a `translate` of its own and `--ui-swiped`, how much of it is gone, from 0 to 1.
 * `away` is called with the way it was pushed; all three are taken off in the same moment, so the transition of the element takes over from where the finger was.
 * `pulled` hears the way it goes and whether it is far enough to leave, on every change of either; at
 * the end `undefined`, before `away`. With it only the way counts: what was said last is what happens, and
 * a quick flick does nothing that was not announced. `least`: it is far enough after so many px, where that is more than
 * its share: what it says has to be read first.
 * The answer ends it at once, wherever the finger is: for an element that goes, or closes, before it is let go.
 */
export function swipe(event: PointerEvent, element: HTMLElement, ways: readonly Way[], away: (way: Way) => void, pulled?: (way: Way | undefined, far: boolean) => void, least?: (way: Way) => number): () => void {
  if (event.button !== 0 || !event.isPrimary || ways.length === 0) return () => undefined
  const { pointerId, clientX, clientY } = event
  let way: Way | undefined
  let by = 0
  /** What was said last: a row that has another width when it is let go does what it announced. */
  let far = false
  let told = ''
  /** Where it was in the last tenth of a second: how fast it goes when it is let go. */
  let trail: { at: number; by: number }[] = []

  const size = (): number => (way === 'left' || way === 'right' ? element.offsetWidth : element.offsetHeight)
  const isFar = (): boolean => way !== undefined && by > Math.max(size() * enough.share, least?.(way) ?? 0)
  function tell(): void {
    far = isFar()
    if (told === `${way} ${far}`) return
    told = `${way} ${far}`
    pulled?.(way, far)
  }
  const along = ({ clientX: x, clientY: y }: PointerEvent): Record<Way, number> => ({ right: x - clientX, left: clientX - x, down: y - clientY, up: clientY - y })

  function move(now: PointerEvent): void {
    if (now.pointerId !== pointerId) return
    // Taken off the page under the finger, with its list or alone.
    if (!element.isConnected) return end()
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
    element.style.setProperty('--ui-swiped', `${Math.min(1, Math.max(0, by / size())).toFixed(3)}`)
    tell()
  }

  function up(now: PointerEvent): void {
    if (now.pointerId !== pointerId) return
    const recent = trail.filter(({ at }) => now.timeStamp - at < 100)
    // A quick flick can be a single step: then from where it began.
    const first = recent.length > 1 ? recent[0]! : { at: event.timeStamp, by: 0 }
    const speed = recent.length > 0 ? (by - first.by) / Math.max(1, now.timeStamp - first.at) : 0
    // What was taken off the page meanwhile has nothing left to push away.
    const leaves = way !== undefined && element.isConnected && by > 0 && (far || (!pulled && speed > enough.speed))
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
  /** A second finger makes it a pinch: it comes back, and lifting one of them pushes nothing away. */
  function another(now: PointerEvent): void {
    if (now.pointerId !== pointerId) end()
  }

  function end(): void {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', cancel)
    window.removeEventListener('pointerdown', another, true)
    if (!way) return
    way = undefined
    tell()
    delete element.dataset['swiping']
    element.style.removeProperty('transition')
    element.style.removeProperty('translate')
    element.style.removeProperty('--ui-swiped')
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', cancel)
  window.addEventListener('pointerdown', another, true)
  return end
}
