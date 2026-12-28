// The walk through the stops of a tour: when it goes on, where Back leads, which page a stop stands on,
// and what to say while its target is not there. Tour.vue draws it.
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { controlOf, fieldRefusal, fill, formRefusal, isSubmit, press } from '../../agent/act'
import { refusalText, type Refusal } from '../../agent/refusal'
import { resolveTarget } from '../../agent/types'
import type { TourStop } from './tour'

/** What the person did stays in sight before the tour goes on, in ms. */
const beat = 400
/** From then on a target that has not come is not just late, in ms. */
const late = 2500
/** How often it looks whether they found another way, in ms. */
const again = 200

export interface WalkOptions {
  /** The button does the step for the person. */
  acts: () => boolean
  /** A stop begins. */
  begins: (index: number) => void
  /** Its target was seen, on this page. */
  stands: (index: number, path: string | undefined) => void
  /** There is no further stop. */
  ends: () => void
}

export function useWalk(options: WalkOptions) {
  const { t } = useI18n()
  const router = useRouter()
  const stops = shallowRef<TourStop[]>([])
  const index = ref<number>()
  const stop = computed(() => (index.value === undefined ? undefined : stops.value[index.value]))
  /** The target is there, is looked for, or did not come. */
  const sight = ref<'there' | 'looking' | 'gone'>('looking')
  /** The field of this stop holds something. */
  const holds = ref(false)
  /** Why the step did not go through. */
  const refused = ref('')
  /** The stop Back leads to. */
  const back = ref<number>()

  let timer: ReturnType<typeof setTimeout> | undefined
  let watcher: ReturnType<typeof setInterval> | undefined
  /** The step is done; only the beat is left. */
  let going = false
  /** What the next stop shows was on the page already when this one began. */
  let nextWasThere = false
  /** Taken up again on another page than its own. */
  let stays = false
  /** The pages the stops were seen on: a tour that began here comes back here. */
  const seenOn = new Map<number, string>()

  const here = (): string | undefined => router?.currentRoute.value.fullPath
  const pathOf = (at: number): string | undefined => seenOn.get(at) ?? stops.value[at]?.path
  /** The page of this stop, if another one is open. */
  const elsewhere = computed(() => {
    const path = index.value === undefined ? undefined : pathOf(index.value)
    return path !== undefined && path !== here() ? path : undefined
  })

  function rest(): void {
    clearTimeout(timer)
    clearInterval(watcher)
    going = false
  }

  /** `opens`: the page it stands on is opened; not where the person has just gone to another one. */
  function go(to: number, opens = true): void {
    rest()
    const next = stops.value[to]
    if (!next) return options.ends()
    index.value = to
    sight.value = 'looking'
    refused.value = ''
    back.value = undefined
    holds.value = false
    options.begins(to)
    const path = pathOf(to)
    stays = !opens
    if (opens && path !== undefined && path !== here()) void router?.push(path)
    timer = setTimeout(() => { if (sight.value === 'looking') sight.value = 'gone' }, late)
    if (next.until === 'press') watcher = setInterval(ahead, again)
  }

  /** On to the next stop after a beat, unless `check` finds then that the page sent the person back. */
  function advance(after = beat, check: () => Refusal | undefined = () => undefined): void {
    rest()
    going = true
    refused.value = ''
    timer = setTimeout(() => {
      const refusal = check()
      if (refusal) refuse(refusal)
      else go(index.value! + 1)
    }, after)
  }
  function refuse(refusal: Refusal): void {
    going = false
    refused.value = refusalText(refusal, t)
  }

  /** They found another way, a key or a menu: what the next stop shows is there now. */
  function ahead(): void {
    const next = stops.value[(index.value ?? 0) + 1]
    if (next && sight.value === 'there' && !nextWasThere && resolveTarget(next.target) !== null) advance()
  }

  /** The nearest stop before this one that can be shown: what a press opened may lie over the button that opened it. */
  function before(): number | undefined {
    for (let at = index.value! - 1; at >= 0; at -= 1) {
      const { until, target } = stops.value[at]!
      if (until !== 'there' && (resolveTarget(target) !== null || pathOf(at) !== here())) return at
    }
    return undefined
  }

  function found(there: boolean): void {
    if (!stop.value || going) return
    if (!there) {
      // It was there and is gone: they closed the dialog, or went to another page.
      if (sight.value === 'there' || (stays && elsewhere.value !== undefined)) sight.value = 'gone'
    } else {
      clearTimeout(timer)
      sight.value = 'there'
      // Not the page that is still being left: a stop with a page of its own has it from the start.
      const path = pathOf(index.value!) ?? here()
      if (path !== undefined) seenOn.set(index.value!, path)
      options.stands(index.value!, path)
      const next = stops.value[index.value! + 1]
      nextWasThere = next !== undefined && resolveTarget(next.target) !== null
      if (stop.value.until === 'there') advance(0)
      else if (stop.value.until === 'value') enter(control())
    }
    back.value = before()
  }

  function control(): HTMLElement | null {
    const target = stop.value && resolveTarget(stop.value.target)
    return target ? controlOf(target) : null
  }

  /** A field that is asked for can be typed in at once; on a touch screen its keyboard waits for a finger. */
  function enter(field: HTMLElement | null): void {
    holds.value = filled(field)
    const free = document.activeElement === document.body || document.activeElement?.closest('[data-agent-ui]')
    if (free && document.hasFocus() && !matchMedia('(pointer: coarse)').matches) field?.focus({ preventScroll: true })
  }

  /** The person used the target. An empty field is no answer yet, and a form may have sent them back. */
  function acted(): void {
    const used = control()
    if (stop.value?.until === 'next' || (stop.value?.until === 'value' && !filled(used))) return
    const refusal = fieldRefusal(sentBack)
    if (refusal) return refuse(refusal)
    const form = used && isSubmit(used) ? used.form : null
    advance(beat, () => (form ? formRefusal(form) : undefined))
  }

  /** The button does the step, and does not only pass over it. */
  const does = computed(() => options.acts() && sight.value === 'there' && (stop.value?.until === 'press' || (stop.value?.until === 'value' && !holds.value)))
  /** The step is not done yet: the button passes over it. */
  const skips = computed(() => !does.value && (sight.value !== 'there' || stop.value?.until === 'press' || (stop.value?.until === 'value' && !holds.value)))

  /** The button. */
  async function next(): Promise<void> {
    const target = stop.value && resolveTarget(stop.value.target)
    if (!stop.value || !target || !does.value) return go((index.value ?? 0) + 1)
    rest()
    const refusal = stop.value.until === 'value' ? await fill(target, stop.value.value ?? '') : await press(target)
    if (refusal) refuse(refusal)
    else advance()
  }

  /** The field the browser sent the person back to when they pressed a button that sends a form. */
  let sentBack: HTMLInputElement | null = null
  function onInvalid(event: Event): void {
    sentBack ??= event.target as HTMLInputElement
    setTimeout(() => { sentBack = null }, 50)
  }
  function onInput(event: Event): void {
    if (stop.value?.until === 'value' && event.target === control()) holds.value = filled(event.target as HTMLElement)
  }
  document.addEventListener('invalid', onInvalid, true)
  document.addEventListener('input', onInput, true)

  /** Another tour, or none. `kept`: it was here before, at that stop. */
  function set(list: TourStop[], kept?: { index: number; path?: string | undefined }): void {
    rest()
    seenOn.clear()
    index.value = undefined
    stops.value = list
    if (kept?.path !== undefined) seenOn.set(kept.index, kept.path)
    if (list.length > 0) go(kept?.index ?? 0, kept === undefined)
  }
  function leave(): void {
    rest()
    index.value = undefined
  }
  onBeforeUnmount(() => {
    rest()
    document.removeEventListener('invalid', onInvalid, true)
    document.removeEventListener('input', onInput, true)
  })

  return { stops, index, stop, sight, refused, back, elsewhere, does, skips, go, next, found, acted, set, leave }
}

const filled = (field: HTMLElement | null): boolean => (field instanceof HTMLInputElement && ['checkbox', 'radio'].includes(field.type) ? field.checked : ((field as HTMLInputElement | null)?.value ?? '') !== '')
