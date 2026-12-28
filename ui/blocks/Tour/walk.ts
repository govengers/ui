// The walk through the stops of a tour: when it goes on, where Back leads, which page a stop stands on,
// and what to say while its target is not there. Tour.vue draws it.
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { fill, press, valueOf, wantsOn } from '../../agent/act'
import { answerTo, fieldRefusal } from '../../agent/answer'
import { controlOf } from '../../agent/control'
import { refusalText, type Refusal } from '../../agent/refusal'
import { openDialog, resolveTarget } from '../../agent/types'
import type { TourStop } from './tour'

/** What the person did stays in sight before the tour goes on, in ms. */
const beat = 400
/** From then on the card says that the page still answers, in ms. */
const slow = 700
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
  /** The step is done; the page still answers, or only the beat is left. */
  let going = false
  /** The page takes its time with the answer: nothing can be passed over now. */
  const waits = ref(false)
  /** Counts what was begun, so that an answer to something older changes nothing. */
  let turn = 0
  /** What the page makes of a press on this stop's button. */
  let answer: ReturnType<typeof answerTo> | undefined
  /** Where the person stood when this stop was shown, and the later stops that could not be seen from there. */
  let from: { dialog: HTMLElement | null; path: string | undefined; hidden: number[] } | undefined
  /** Enter ended the field before: the keyboard goes on to what is asked for now. */
  let hands = false
  /** The form of this stop was sent, in whatever way: the first stop that is not about it. */
  let sent: number | undefined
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
    going = waits.value = false
    turn += 1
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
    from = answer = sent = undefined
    options.begins(to)
    const path = pathOf(to)
    stays = !opens
    if (opens && path !== undefined && path !== here()) void router?.push(path)
    timer = setTimeout(() => { if (sight.value === 'looking') sight.value = 'gone' }, late)
    if (next.until === 'press') watcher = setInterval(() => { if (sight.value === 'there' && ahead() === to + 1) void advance() }, again)
  }

  /** On to a stop, the next one, after a beat and once the page has answered; not when it sent the person back. */
  async function advance(after = beat, answered: () => Promise<Refusal | undefined> = async () => undefined, to = index.value! + 1): Promise<void> {
    rest()
    going = true
    refused.value = ''
    const mine = turn
    const long = setTimeout(() => { if (mine === turn) waits.value = true }, slow)
    const [refusal] = await Promise.all([answered(), new Promise(resolve => { timer = setTimeout(resolve, after) })])
    clearTimeout(long)
    if (mine !== turn) return
    if (refusal) refuse(refusal)
    else go(to)
  }
  /** Back to the field the page complains about, where the tour has asked for it; else it says why at the button. */
  function refuse(refusal: Refusal): void {
    const field = stops.value.findIndex(({ until, target }, at) => at < index.value! && until === 'value' && wrong(resolveTarget(target)))
    if (field >= 0) return go(field)
    going = waits.value = false
    refused.value = refusalText(refusal, t)
    listen()
  }
  /** Asked before the press, so that only what is said after it is its answer. */
  function listen(): void {
    const own = control()
    answer = own ? answerTo(own) : undefined
  }

  /** A later stop that came into sight since this one was shown: they found another way, or went ahead of the tour. */
  const ahead = (): number | undefined => from?.hidden.find(at => resolveTarget(stops.value[at]!.target) !== null)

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
    if (!there) return lost()
    clearTimeout(timer)
    sight.value = 'there'
    // Not the page that is still being left: a stop with a page of its own has it from the start.
    const path = pathOf(index.value!) ?? here()
    if (path !== undefined) seenOn.set(index.value!, path)
    options.stands(index.value!, path)
    from ??= { dialog: openDialog(), path: here(), hidden: stops.value.map((_, at) => at).filter(at => at > index.value! && resolveTarget(stops.value[at]!.target) === null) }
    listen()
    const own = control()
    if (stop.value.until === 'there') void advance(0)
    else if (stop.value.until === 'value') enter(own)
    if (hands) own?.focus({ preventScroll: true })
    hands = false
    back.value = before()
  }

  /** The target was there and is not any more, or has not come. */
  function lost(): void {
    back.value = before()
    const was = sight.value === 'there'
    if (!was && !(stays && elsewhere.value !== undefined)) return
    sight.value = 'gone'
    if (!was) return
    // They sent the form themselves, or went where a later stop stands: the tour comes after them.
    const went = openDialog() !== null && openDialog() !== from?.dialog || here() !== from?.path
    const to = sent ?? (went ? ahead() : undefined)
    if (to !== undefined) return void advance(0, undefined, to)
    // They closed what an earlier press had opened: that press is the next thing to do again.
    if (back.value !== undefined && !elsewhere.value && stops.value[back.value]!.until === 'press') go(back.value)
  }

  function control(): HTMLElement | null {
    const target = stop.value && resolveTarget(stop.value.target)
    return target ? controlOf(target) : null
  }

  /** A field that is asked for can be typed in at once; on a touch screen its keyboard waits for a finger. */
  function enter(field: HTMLElement | null): void {
    holds.value = done(field)
    const free = document.activeElement === document.body || document.activeElement?.closest('[data-agent-ui]')
    if (free && document.hasFocus() && !matchMedia('(pointer: coarse)').matches) field?.focus({ preventScroll: true })
  }

  /** The person used the target. An empty field is no answer yet, and a form may have sent them back. */
  function acted(): void {
    if (going || stop.value?.until === 'next' || (stop.value?.until === 'value' && !done(control()))) return
    const refusal = fieldRefusal(sentBack)
    if (refusal) return refuse(refusal)
    void advance(beat, stop.value?.until === 'press' ? answer : undefined)
  }

  /** The button does the step, and does not only pass over it. */
  const does = computed(() => options.acts() && sight.value === 'there' && (stop.value?.until === 'press' || (stop.value?.until === 'value' && !holds.value)))
  /** The step is not done yet: the button passes over it. */
  const skips = computed(() => !does.value && (sight.value !== 'there' || stop.value?.until === 'press' || (stop.value?.until === 'value' && !holds.value)))

  /** The button, once at a time: a second press would do the step twice, or run away from the page's answer. */
  function next(): void {
    if (going || !stop.value) return
    if (sight.value === 'gone' && elsewhere.value !== undefined) return go(index.value!)
    const target = resolveTarget(stop.value.target)
    if (!target || !does.value) return go(index.value! + 1)
    const { until, value = '' } = stop.value
    void advance(beat, () => (until === 'value' ? fill(target, value) : press(target)))
  }

  /** The field holds what is asked for: something, or for a tick and a switch the state the plan names. */
  function done(field: HTMLElement | null): boolean {
    const on = field ? wantsOn(field, stop.value?.value ?? '') : undefined
    return on === undefined ? filled(field) : valueOf(field!) === String(on)
  }

  /** The field the browser sent the person back to when they pressed a button that sends a form. */
  let sentBack: HTMLInputElement | null = null
  function onInvalid(event: Event): void {
    sentBack ??= event.target as HTMLInputElement
    setTimeout(() => { sentBack = null }, 50)
  }
  function onInput(event: Event): void {
    if (stop.value?.until === 'value' && event.target === control()) holds.value = done(event.target as HTMLElement)
  }
  const formOf = (target: HTMLElement | null): HTMLFormElement | null => (target ? (controlOf(target) as HTMLInputElement).form ?? target.closest('form') : null)
  function onSubmit(event: Event): void {
    const form = formOf(control())
    if (index.value === undefined || !form || form !== event.target) return
    const behind = stops.value.findIndex((each, at) => at > index.value! && formOf(resolveTarget(each.target)) !== form)
    sent = behind < 0 ? stops.value.length : behind
  }
  /** Enter says that a field is done. In the middle of a form it would send the half of it. */
  function onEnter(event: KeyboardEvent): void {
    const field = control()
    if (event.key !== 'Enter' || event.isComposing || event.target !== field || !(field instanceof HTMLInputElement) || stop.value?.until !== 'value') return
    // A list that is open takes it; the last field of a form sends it, as everywhere.
    if (field.getAttribute('aria-expanded') === 'true' || !field.form) return
    const next = stops.value[index.value! + 1]
    if (!next || formOf(resolveTarget(next.target)) !== field.form) return
    event.preventDefault()
    if (going || !done(field)) return
    hands = true
    void advance(0)
  }
  const heard = { invalid: onInvalid, input: onInput, submit: onSubmit, keydown: onEnter as (event: Event) => void }
  for (const [type, hear] of Object.entries(heard)) document.addEventListener(type, hear, true)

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
    for (const [type, hear] of Object.entries(heard)) document.removeEventListener(type, hear, true)
  })

  return { stops, index, stop, sight, waits, refused, back, elsewhere, does, skips, go, next, found, acted, set, leave }
}

/** The page marks it as wrong. */
const wrong = (field: HTMLElement | null): boolean => field !== null && controlOf(field).matches('[aria-invalid="true"], :invalid')

const filled = (field: HTMLElement | null): boolean => (field instanceof HTMLInputElement && ['checkbox', 'radio'].includes(field.type) ? field.checked : ((field as HTMLInputElement | null)?.value ?? '') !== '')
