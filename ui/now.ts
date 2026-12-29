// now: the application's clock. Relative times ("3 minutes ago") and running times ("4m 12s") of a
// whole page follow one timer per step, on the full second or minute, so they change together. It
// rests while the page is hidden and is right again in the moment it is seen.
import { computed, onScopeDispose, shallowRef, toValue, watch, type MaybeRefOrGetter, type Ref, type ShallowRef } from 'vue'

const steps = { second: 1000, minute: 60_000 } as const
export type NowStep = keyof typeof steps

// Asked each time, so that a sample that replaces the page's Date is heard.
const real = (): number => Date.now()
let read = real

/** The moment it is, by the application's clock. */
export function now(): Date {
  return new Date(read())
}

/** Runs the application on another clock: a sample whose day is fixed, a test. Without an argument the real one is back. */
export function setClock(clock: () => number = real): void {
  read = clock
  for (const ticker of tickers.values()) refresh(ticker)
}

interface Ticker { step: number; time: ShallowRef<Date>; users: number; timer: ReturnType<typeof setTimeout> | undefined }
const tickers = new Map<NowStep, Ticker>()

function refresh(ticker: Ticker): void {
  clearTimeout(ticker.timer)
  ticker.time.value = now()
  if (ticker.users > 0 && !document.hidden) wait(ticker)
}

/** A timer may fire a little early: then it looks again after so many milliseconds. */
const early = 20

/** Until the next full step. `before` is what the clock said the last time: one that stands still is looked at once a step. */
function wait(ticker: Ticker, before?: number): void {
  const { step } = ticker
  const at = read()
  const next = (Math.floor(at / step) + 1) * step
  const mine = ticker.timer = setTimeout(() => {
    const late = read() - next
    // The full second itself, not the few milliseconds after it: a running time never skips one.
    if (late >= 0 || late < -early) ticker.time.value = late >= 0 && late < step / 2 ? new Date(next) : now()
    // Whoever heard it may have been the last one to need it, or have begun the next wait.
    if (ticker.users > 0 && ticker.timer === mine) wait(ticker, at)
  }, at === before ? step : Math.max(early, next - at))
}

function onVisibility(): void {
  for (const ticker of tickers.values()) {
    if (document.hidden) clearTimeout(ticker.timer)
    else refresh(ticker)
  }
}

function join(step: NowStep): Ticker {
  let ticker = tickers.get(step)
  if (!ticker) tickers.set(step, ticker = { step: steps[step], time: shallowRef(now()), users: 0, timer: undefined })
  if ([...tickers.values()].every((other) => other.users === 0)) document.addEventListener('visibilitychange', onVisibility)
  if (ticker.users++ === 0) refresh(ticker)
  return ticker
}

function leave(ticker: Ticker): void {
  if (--ticker.users === 0) clearTimeout(ticker.timer)
  if ([...tickers.values()].every((other) => other.users === 0)) document.removeEventListener('visibilitychange', onVisibility)
}

/**
 * The time now, changing with every full minute or second. `running` stops it: a job that ended needs
 * no clock, and the last time stays. Take `second` only for something a person watches run.
 */
export function useNow(step: NowStep = 'minute', running: MaybeRefOrGetter<boolean> = true): Readonly<Ref<Date>> {
  const held = shallowRef(now())
  const ticker = shallowRef<Ticker>()
  /** The same one, for `stop`: a row that is taken out of a list stops while the list is being drawn, and a list that read `ticker` there would be drawn once more, over the way its rows were just going. */
  let joined: Ticker | undefined
  const stop = (): void => {
    if (!joined) return
    leave(joined)
    joined = ticker.value = undefined
  }
  watch(() => toValue(running), (runs) => {
    if (runs) ticker.value = joined ??= typeof document === 'undefined' ? undefined : join(step)
    else {
      held.value = now()
      stop()
    }
  }, { immediate: true, flush: 'sync' })
  onScopeDispose(stop)
  return computed(() => ticker.value?.time.value ?? held.value)
}
