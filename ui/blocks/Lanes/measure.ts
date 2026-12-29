// measure: what Lanes has to know in px: the room for the time, the height of a line, how long a text is,
// and which part of the time is in sight. Read from the page, so the look and the density decide.
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch, type Ref } from 'vue'
import { unitWidth, type Axis } from './axis'

/** Until there is a layout (a test, the server), and what the stylesheet says by default. */
const first = { box: 0, name: 0, ends: 0, track: 28, pad: 4, sums: 24, line: 1 }

export function useMeasure(box: Readonly<Ref<HTMLElement | null>>, axis: () => Axis, zoom: () => number) {
  const size = ref({ ...first })
  /** The units in sight, for the arrows to a bar that is outside. */
  const sight = shallowRef({ from: 0, to: Infinity })
  const font = ref('')
  const figures = ref('')
  let observer: ResizeObserver | undefined
  let frame = 0

  const px = computed(() => {
    const { box: width, name, ends } = size.value
    const { units, scale } = axis()
    // Never an empty strip behind the last day: a short range takes the width there is.
    const least = Math.max(0, width - name - ends) / units
    if (scale === 'elapsed') return (least || 800) * Math.max(1, zoom())
    // Three days that do not fit are no reason to scroll.
    return zoom() === 1 && unitWidth[scale] <= least * 1.12 ? least : Math.max(unitWidth[scale] * zoom(), least)
  })

  /** The same, when the wheel has come to rest: what is written on four hundred bars is not weighed anew at each notch. */
  const calm = ref(px.value)
  let changed = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  watch(px, (now) => {
    clearTimeout(timer)
    const quiet = performance.now() - changed > 200
    changed = performance.now()
    if (quiet) calm.value = now
    else timer = setTimeout(() => { calm.value = now }, 120)
  }, { flush: 'sync' })

  function read(): void {
    const element = box.value
    const probe = element?.querySelector<HTMLElement>('[data-lanes-probe]')
    if (!element || !probe) return
    const style = getComputedStyle(probe)
    // No room at all, 0, is a measure too.
    const number = (value: string, or: number): number => (Number.isNaN(parseFloat(value)) ? or : parseFloat(value))
    const width = (part: string): number => element.querySelector<HTMLElement>(`[data-lanes-part="${part}"]`)?.offsetWidth ?? 0
    const next = { box: element.clientWidth, name: width('name'), ends: width('ends'), track: number(style.width, first.track), pad: number(style.height, first.pad), sums: number(style.marginBlockStart, first.sums), line: number(style.getPropertyValue('--ui-border-width'), first.line) }
    if (Object.keys(next).some((key) => next[key as keyof typeof next] !== size.value[key as keyof typeof next])) size.value = next
    font.value = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    figures.value = `600 ${style.fontSize} ${style.getPropertyValue('--ui-font-figures').trim() || style.fontFamily}`
    look()
  }
  /** Called too when the units have another width, but only after the box has scrolled to its place: reading
      in between has the browser lay out all rows twice for one notch of the wheel. */
  function look(): void {
    const element = box.value
    if (!element) return
    const from = Math.abs(element.scrollLeft) / px.value
    const to = from + Math.max(0, size.value.box - size.value.name - size.value.ends) / px.value || Infinity
    // Down the rows nothing changes here.
    if (from !== sight.value.from || to !== sight.value.to) sight.value = { from, to }
  }
  function onScroll(): void {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(look)
  }
  onMounted(() => {
    read()
    if (typeof ResizeObserver !== 'undefined') observer = new ResizeObserver(read)
    // The letters of the look arrive after the first paint and are wider or narrower. `ready` alone is not enough:
    // before the first text of a face is drawn nothing has been asked for, and it is ready at once.
    document.fonts?.addEventListener('loadingdone', weigh)
    void document.fonts?.ready.then(weigh)
  })
  watch(box, (now, before) => {
    before?.removeEventListener('scroll', onScroll)
    observer?.disconnect()
    if (!now) return
    now.addEventListener('scroll', onScroll, { passive: true })
    read()
    observer?.observe(now)
    for (const part of now.querySelectorAll('[data-lanes-part], [data-lanes-probe]')) observer?.observe(part)
  }, { flush: 'post' })
  onBeforeUnmount(() => {
    observer?.disconnect()
    cancelAnimationFrame(frame)
    clearTimeout(timer)
    document.fonts?.removeEventListener('loadingdone', weigh)
    box.value?.removeEventListener('scroll', onScroll)
  })

  // ---- Texts ----

  const widths = new Map<string, number>()
  const arrived = ref(0)
  let pen: CanvasRenderingContext2D | null | undefined
  /** Every text anew: other letters are there. */
  function weigh(): void {
    widths.clear()
    read()
    arrived.value += 1
  }
  /** The px a text takes on a bar, or a figure under it. */
  function textWidth(text: string, asFigure = false): number {
    void arrived.value
    const letters = asFigure ? figures.value : font.value
    const key = `${letters} ${text}`
    let width = widths.get(key)
    if (width === undefined) {
      pen ??= typeof CanvasRenderingContext2D === 'undefined' ? null : document.createElement('canvas').getContext('2d')
      if (pen && letters) pen.font = letters
      // On the page every digit is as wide as a 0 (`tabular-nums` in base.css). A canvas knows nothing of that, and its 1 is narrow.
      width = pen && letters ? pen.measureText(text.replace(/\d/g, '0')).width : text.length * 7
      widths.set(key, width)
    }
    return width
  }

  return { size, px, calm, sight, textWidth, read, look }
}
export type Measure = ReturnType<typeof useMeasure>
