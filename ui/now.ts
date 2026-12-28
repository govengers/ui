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

/** A timer may fire this many milliseconds early. */
const early = 20

function wait(ticker: Ticker): void {
  const { step } = ticker
  const next = (Math.floor(read() / step) + 1) * step
  // At least a moment apart: a clock that stands still shortly before the full second must not spin.
  ticker.timer = setTimeout(() => {
    // The full second itself, not the few milliseconds after it: a running time never skips one.
    const late = read() - next
    ticker.time.value = late > -early && late < step / 2 ? new Date(next) : now()
    wait(ticker)
  }, Math.max(early, next - read()))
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
  const stop = (): void => {
    if (!ticker.value) return
    leave(ticker.value)
    ticker.value = undefined
  }
  watch(() => toValue(running), (runs) => {
    if (runs) ticker.value ??= typeof document === 'undefined' ? undefined : join(step)
    else {
      held.value = now()
      stop()
    }
  }, { immediate: true, flush: 'sync' })
  onScopeDispose(stop)
  return computed(() => ticker.value?.time.value ?? held.value)
}
