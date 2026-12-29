// The walk through the stops of a tour: when it goes on, where Back leads, which page a stop stands on,
// and what to say while its target is not there. Tour.vue draws it.
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { blocked, fill, press, strike, stroke, valueOf, wantsOn } from '../../agent/act'
import { answerTo, fieldRefusal } from '../../agent/answer'
import { controlOf, nameOf } from '../../agent/control'
import { refusalText, type Failure } from '../../agent/refusal'
import { came, openDialog, resolveTarget, selectorOf } from '../../agent/types'
import type { TourStop } from './tour'

/** What the person did stays in sight before the tour goes on, in ms: longer where it leaves the page they did it on. */
const beat = 400
const farewell = 1500
/** From then on the card says that the page still answers, in ms. */
const slow = 700
/** From then on a target that has not come is not just late, in ms. */
const late = 2500
/** So long a stop waits for what the page brings by itself, before it says that it has not come, in ms. */
const patience = 15_000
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
  /** The page asks for this field: without it nothing goes on, so it cannot be passed over. */
  const needed = ref(false)
  /** Something like the target stands here, but this is not its page. */
  const strayed = ref(false)
  /** There is something to go on to without this step; else only doing it or leaving is left. */
  const passable = ref(true)
  /** Why the step did not go through. */
  const refused = ref('')
  /** The stop Back leads to. */
  const back = ref<number>()

  let timer: ReturnType<typeof setTimeout> | undefined
  let watcher: ReturnType<typeof setInterval> | undefined
  /** The step is done; the page still answers, or only the beat is left. */
  const going = ref(false)
  /** The step is done and answered; what it did stays in sight for a moment before the tour leaves the page. */
  const leaving = ref(false)
  /** The page takes its time with the answer: nothing can be passed over now. */
  const waits = ref(false)
  /** Counts what was begun, so that an answer to something older changes nothing. */
  let turn = 0
  /** What the page makes of a press on this stop's button. */
  let answer: ReturnType<typeof answerTo> | undefined
  /** Where the person stood when this stop was shown, and the later stops that could not be seen from there. */
  let from: { dialog: HTMLElement | null; path: string | undefined; hidden: number[] } | undefined
  /** Later stops whose result stood there before this one began: it says nothing about them. */
  let stood = new Set<number>()
  /** Enter ended the field before: the keyboard goes on to what is asked for now. */
  let hands = false
  /** The form of this stop was sent, in whatever way: the first stop that is not about it. */
  let sent: number | undefined
  /** Taken up again on another page than its own. */
  let stays = false
  /** The pages the stops were seen on: a tour that began here comes back here. */
  const seenOn = new Map<number, string>()
  /** Stops whose deed is done and took its button along: a request that was approved, a card that was moved. */
  const spent = new Set<number>()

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
    going.value = waits.value = leaving.value = false
    turn += 1
  }

  /** `opens`: the page it stands on is opened; not where the person has just gone to another one. */
  function go(to: number, opens = true): void {
    rest()
    const next = stops.value[to]
    if (!next) return options.ends()
    index.value = to
    if (to === 0) spent.clear()
    sight.value = 'looking'
    refused.value = ''
    back.value = undefined
    holds.value = needed.value = strayed.value = false
    from = answer = sent = undefined
    stood = new Set(stops.value.flatMap(({ until, brings }, at) => (at > to && until === 'press' && brings && came(brings) ? [at] : [])))
    options.begins(to)
    const path = pathOf(to)
    stays = !opens
    if (opens && path !== undefined && path !== here()) void router?.push(path)
    timer = setTimeout(() => {
      if (sight.value !== 'looking') return
      sight.value = 'gone'
      strayed.value = elsewhere.value !== undefined && resolveTarget(next.target) !== null
    }, next.until === 'there' ? patience : late)
    // Two waits for the same thing: nothing changes on the page that could be told.
    const mine = turn
    if (next.until === 'there') void nextTick(() => { if (mine === turn && resolveTarget(next.target) !== null) found(true) })
    look()
  }

  /** Whether they have done it in some way the tour does not hear: by hand, by a key, further on in the page. */
  function look(): void {
    clearInterval(watcher)
    const { until, brings } = stop.value!
    if (until === 'press' || until === 'done') watcher = setInterval(() => {
      const over = through()
      if (over !== undefined) return void advance(beat, undefined, over + 1)
      if (sight.value === 'looking') return
      passable.value = beyond() < stops.value.length
      if (brings === undefined && sight.value === 'there' && ahead() === index.value! + 1) void advance()
    }, again)
    if (until === 'value') watcher = setInterval(() => {
      const over = through()
      if (over !== undefined) void advance(beat, undefined, over + 1)
      else if (sight.value === 'there' && taken()) void advance()
    }, again)
  }

  /** A later press whose result can come before its turn, and has not yet. */
  const ripe = (at: number): boolean => at > index.value! && stops.value[at]!.until === 'press' && stops.value[at]!.brings !== undefined && !stood.has(at)
  /** What this stop or such a later one brings is there: whoever writes "rev D" and presses Enter has done the stop with the results, too. */
  function through(): number | undefined {
    return stops.value.flatMap(({ brings }, at) => (brings !== undefined && (at === index.value || ripe(at)) && came(brings) ? [at] : [])).at(-1)
  }

  /** On to a stop, the next one, after a beat and once the page has answered; not when it sent the person back. */
  async function advance(after = beat, answered: () => Promise<Failure | undefined> = async () => undefined, to = index.value! + 1, takes = slow): Promise<void> {
    rest()
    going.value = true
    refused.value = ''
    const mine = turn
    const long = setTimeout(() => { if (mine === turn) waits.value = true }, takes)
    const rests = (ms: number) => new Promise(resolve => { timer = setTimeout(resolve, ms) })
    const [refusal] = await Promise.all([answered(), rests(after)])
    clearTimeout(long)
    if (mine !== turn) return
    if (refusal) return refuse(refusal)
    if (isSpent()) spent.add(index.value!)
    const next = taken() ? past() : to
    const page = pathOf(next)
    if (after > 0 && page !== undefined && page !== here()) {
      leaving.value = true
      await rests(farewell - after)
      if (mine !== turn) return
    }
    go(next)
  }
  /** Back to the field the page complains about, where the tour has asked for it; else it says why at the button. */
  function refuse(refusal: Failure): void {
    const field = stops.value.findIndex(({ until, target }, at) => at < index.value! && until === 'value' && wrong(resolveTarget(target)))
    if (field >= 0) return go(field)
    going.value = waits.value = false
    // What the keys did not do is still to be done: the sentence of the stop says how.
    refused.value = refusal.why === 'still' && stop.value?.text ? t('ui.tourStill', { text: stop.value.text }) : refusalText(refusal, t)
    listen()
    // What the button could not do they may do themselves.
    look()
  }
  /** Asked before the press, so that only what is said after it is its answer. */
  function listen(): void {
    const own = control()
    answer = own ? answerTo(own) : undefined
  }

  /** A later stop that came into sight since this one was shown: they found another way, or went ahead of the tour. */
  const ahead = (): number | undefined => from?.hidden.find(at => resolveTarget(stops.value[at]!.target) !== null)

  /**
   * Where passing over leads: to the next stop that can be shown without what this one would have done, a page
   * of its own brings its stop along. Behind a dialog that is not opened there is nothing to see.
   */
  function beyond(): number {
    const at = stops.value.findIndex(({ until, target }, at) => at > index.value! && until !== 'there' && (resolveTarget(target) !== null || (pathOf(at) !== undefined && pathOf(at) !== here())))
    return at < 0 ? stops.value.length : at
  }

  /** This stop cannot be done a second time: what was pressed is gone, or what it was to bring is there. */
  function isSpent(): boolean {
    const { until, target, brings } = stop.value!
    if (brings !== undefined) return came(brings)
    if (until !== 'press' || openDialog() !== from?.dialog) return false
    // Where the press led to another page or opened something over this one, the button is still there behind it.
    if (here() === from?.path) return resolveTarget(target) === null
    // On the same page the next record came up: nothing like the button is left, not even out of sight.
    const page = (path: string | undefined): string | undefined => path?.split(/[?#]/)[0]
    return page(here()) === page(from?.path) && document.querySelector(selectorOf(target)) === null
  }
  /** Where Back leads: the stop before, while it can still be shown and done. Past a form that is closed there is nothing to go back to. */
  function behind(): number | undefined {
    const at = before()
    return at !== undefined && !spent.has(at) && stops.value.slice(at + 1, index.value).every(({ until }) => until === 'there') ? at : undefined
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
    if (!stop.value || going.value) return
    if (!there) return lost()
    // The same control stands on another page than the one the stop belongs to: it is not the one that is meant.
    // Still on the way there it is only passed by; taken up again elsewhere, the person is told.
    if (from === undefined && elsewhere.value !== undefined) {
      if (stays) [sight.value, strayed.value] = ['gone', true]
      return
    }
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
    back.value = behind()
    passable.value = index.value === stops.value.length - 1 || beyond() < stops.value.length
  }

  /** The target was there and is not any more, or has not come. */
  function lost(): void {
    // In the hand it is drawn elsewhere, or not at all.
    if (stop.value?.until === 'done' && document.querySelector('[data-lifted]')) return
    back.value = behind()
    const was = sight.value === 'there'
    if (!was && !(stays && elsewhere.value !== undefined)) return
    sight.value = 'gone'
    if (!was) return
    // They sent the form themselves, or went where a later stop stands: the tour comes after them.
    const went = openDialog() !== null && openDialog() !== from?.dialog || here() !== from?.path
    const to = sent ?? (went ? ahead() : undefined)
    if (to !== undefined) return void advance(0, undefined, to)
    // They closed what an earlier press had opened: that press is the next thing to do again. Unless what they chose there is on its way.
    const reopen = (): void => {
      const opened = before()
      if (opened !== undefined && !elsewhere.value && stops.value[opened]!.until === 'press') go(opened)
    }
    if (stop.value?.brings === undefined && !stops.value.some((_, at) => ripe(at))) return reopen()
    const mine = turn
    timer = setTimeout(() => { if (mine === turn && sight.value === 'gone' && through() === undefined) reopen() }, 2 * beat)
  }

  function control(): HTMLElement | null {
    const target = stop.value && resolveTarget(stop.value.target)
    return target ? controlOf(target) : null
  }

  /** A field that is asked for can be typed in at once; on a touch screen its keyboard waits for a finger. */
  function enter(field: HTMLElement | null): void {
    holds.value = done(field)
    needed.value = field?.matches(':required, [aria-required="true"]') === true
    const free = document.activeElement === document.body || document.activeElement?.closest('[data-agent-ui]')
    if (free && document.hasFocus() && !matchMedia('(pointer: coarse)').matches) field?.focus({ preventScroll: true })
  }

  /** The person used the target. An empty field is no answer yet, and a form may have sent them back. */
  function acted(): void {
    if (going.value || stop.value?.until === 'next' || stop.value?.until === 'done' || (stop.value?.until === 'value' && !done(control()))) return
    const refusal = fieldRefusal(sentBack)
    if (refusal) return refuse(refusal)
    void advance(beat, stop.value?.until === 'press' ? answer : undefined)
  }

  /** Only doing it goes on: a press, or something done by hand. */
  const asks = (): boolean => stop.value?.until === 'press' || stop.value?.until === 'done'

  /** The button does the step, and does not only pass over it. */
  const does = computed(() => options.acts() && sight.value === 'there' && (asks() || (stop.value?.until === 'value' && !holds.value)))
  /** The step is not done yet: the button passes over it. */
  const skips = computed(() => !does.value && (sight.value !== 'there' || asks() || (stop.value?.until === 'value' && !holds.value)))

  /** The button, once at a time: a second press would do the step twice, or run away from the page's answer. */
  function next(): void {
    if (going.value || !stop.value) return
    if (sight.value === 'gone' && elsewhere.value !== undefined) return go(index.value!)
    const target = resolveTarget(stop.value.target)
    if (!target || !does.value) return go(skips.value ? beyond() : index.value! + 1)
    const { until, value = '', keys, from: begins, brings } = stop.value
    // The keys go one after the other, so that they can be seen: that is not yet a page that takes its time.
    if (keys && brings) return void advance(beat, () => { const mine = turn; return strike(target, keys, brings, () => mine === turn, undefined, begins) }, undefined, slow + (keys.length + 1) * stroke)
    // As for the agent: its own buttons are not pressed, and one that is out of use is no step done.
    const own = controlOf(target)
    if (own.closest('[data-agent-ui]')) return refuse({ why: 'own', name: nameOf(own) })
    void advance(beat, async () => {
      // Left meanwhile: nothing is chosen for them any more.
      const mine = turn
      return until === 'value' ? blocked(target, true) ?? await fill(target, value, () => mine === turn) : await press(target)
    })
  }
  /** Not while the page answers: what it says is about this stop. */
  function goBack(): void {
    if (!going.value && back.value !== undefined) go(back.value)
  }
  // The page has changed under a stop that was looked for: now it may be the right one.
  watch(elsewhere, async (page) => {
    if (page !== undefined || !stop.value || sight.value === 'there') return
    if (strayed.value) [sight.value, strayed.value] = ['looking', false]
    await nextTick()
    if (stop.value && !going.value && resolveTarget(stop.value.target) !== null) found(true)
  })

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
    if (stop.value?.until !== 'value' || event.target !== control()) return
    holds.value = done(event.target as HTMLElement)
    // Exactly what was asked for stands there: a field of a search is not left before one goes on, and its results are the next stop.
    if (going.value || !exact()) return
    const mine = turn
    setTimeout(() => { if (mine === turn && !going.value && exact()) void advance(0) }, beat)
  }
  function exact(): boolean {
    const field = control(), asked = stop.value?.value?.trim().toLowerCase()
    return Boolean(asked) && field !== null && wantsOn(field, asked!) === undefined && valueOf(field).trim().toLowerCase() === asked
  }
  const formOf = (target: HTMLElement | null): HTMLFormElement | null => (target ? (controlOf(target) as HTMLInputElement).form ?? target.closest('form') : null)
  /** The first stop that is not about the form of this one. */
  function past(): number {
    const form = formOf(control())
    const at = stops.value.findIndex((each, at) => at > index.value! && (form === null || formOf(resolveTarget(each.target)) !== form))
    return at < 0 ? stops.value.length : at
  }
  /** The page has emptied the field itself: a message that was sent. Its button is not asked for any more. */
  const taken = (): boolean => stop.value?.until === 'value' && holds.value && control() !== null && !done(control())
  function onSubmit(event: Event): void {
    const form = formOf(control())
    if (index.value !== undefined && form && form === event.target) sent = past()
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
    if (going.value || !done(field)) return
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

  return { stops, index, stop, sight, going, leaving, waits, passable, needed, holds, strayed, refused, back, elsewhere, does, skips, go, goBack, next, found, acted, set, leave }
}

/** The page marks it as wrong. */
const wrong = (field: HTMLElement | null): boolean => field !== null && controlOf(field).matches('[aria-invalid="true"], :invalid')

const filled = (field: HTMLElement | null): boolean => (field instanceof HTMLInputElement && ['checkbox', 'radio'].includes(field.type) ? field.checked : ((field as HTMLInputElement | null)?.value ?? '') !== '')
