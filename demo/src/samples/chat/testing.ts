// The state without a page, for tests: a clock that only a test moves, answers without delay.
import { ref } from 'vue'
import { createClock, installClock } from '../../fake/clock'
import { provideSample, type SampleContext, type Showing } from '../sample'
import { latency } from './server'
import { reset } from './state'

export interface Stand {
  /** Seconds of the office's time go by; what is due on the way happens. */
  pass(seconds: number): void
  show(state: Showing): void
  end(): void
}

export function stand(): Stand {
  const start = new Date('2027-01-19T08:52:00').getTime()
  const clock = createClock(() => start)
  const restore = installClock(clock)
  clock.pause()
  clock.set(start) // a millisecond may have gone by
  const show = ref<Showing>('normal')
  provideSample({ clock, show } as unknown as SampleContext)
  Object.assign(latency, { normal: 0, slow: 0 })
  reset()
  return {
    pass: (seconds) => clock.set(clock.now() + seconds * 1000),
    show: (state) => { show.value = state },
    end() {
      Object.assign(latency, { normal: 150, slow: 2500 })
      clock.reset()
      provideSample(undefined)
      restore()
    },
  }
}
