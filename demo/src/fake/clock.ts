// The clock of a world (makeover direction, part 9): it starts at a fixed moment, runs on in real
// time, and a story may set it. What a colleague does "40 seconds later" is planned on it, so a
// jump brings what was due on the way, and a paused clock holds everything back. installClock()
// makes it the page's own Date: "2 hours ago" and "last 7 days" in every piece then count from it.

export interface Clock {
  /** Milliseconds, as Date.now() answers them. */
  now(): number
  readonly running: boolean
  /** Runs `run` after so many milliseconds of this clock; the answer takes it back. */
  after(milliseconds: number, run: () => void): () => void
  /** Moves the clock to a moment. Forward, everything due on the way runs first, in order, each at its own time. */
  set(moment: number): void
  pause(): void
  resume(): void
  /** The time goes on, what is planned does not happen: for pictures and tests, where nothing may come by itself. */
  hold(): void
  /** Back to the start, with nothing planned; it keeps running or resting as it was. */
  reset(): void
}

interface Plan {
  at: number
  run: () => void
}

/** The browser counts no further, in ms: a longer timer would run at once. */
const longest = 2 ** 31 - 1

// The page's own clock, taken before installClock() can replace it.
const real = Date

/** A clock that starts at `start`; without one it is the real time. */
export function createClock(start: () => number = () => real.now()): Clock {
  let moment = start()
  let since = real.now()
  let running = true
  let held = false
  let plans: Plan[] = []
  let timer: ReturnType<typeof setTimeout> | undefined

  const now = (): number => (running ? moment + (real.now() - since) : moment)

  function move(to: number): void {
    moment = to
    since = real.now()
  }

  function arm(): void {
    clearTimeout(timer)
    timer = undefined
    const next = plans[0]
    if (!running || held || next === undefined) return
    const left = next.at - now()
    timer = setTimeout(() => {
      if (left > longest) return arm()
      // The first plan is due whatever the clock says: a timer may fire a millisecond early.
      const due = Math.max(now(), next.at)
      try {
        for (const plan of plans.filter(({ at }) => at <= due)) {
          // The one before it may have taken it back, or paused the clock.
          if (!running || held) break
          if (!plans.includes(plan)) continue
          plans = plans.filter((other) => other !== plan)
          plan.run()
        }
      } finally {
        arm()
      }
    }, Math.min(longest, Math.max(0, left)))
  }

  return {
    now,
    get running() {
      return running
    },
    after(milliseconds, run) {
      const plan: Plan = { at: now() + milliseconds, run }
      const later = plans.findIndex((other) => other.at > plan.at)
      plans.splice(later < 0 ? plans.length : later, 0, plan)
      arm()
      return () => {
        plans = plans.filter((other) => other !== plan)
        arm()
      }
    },
    set(to) {
      for (let next = plans[0]; !held && next !== undefined && next.at <= to; next = plans[0]) {
        plans.shift()
        move(Math.max(next.at, now()))
        next.run()
      }
      move(to)
      arm()
    },
    pause() {
      move(now())
      running = false
      arm()
    },
    resume() {
      if (running) return
      running = true
      since = real.now()
      arm()
    },
    hold() {
      held = true
      arm()
    },
    reset() {
      plans = []
      move(start())
      arm()
    },
  }
}

/** Makes `clock` what `new Date()` and `Date.now()` answer; the answer puts the real Date back. */
export function installClock(clock: Clock): () => void {
  const before = globalThis.Date
  globalThis.Date = new Proxy(before, {
    construct: (target, given: unknown[]) => Reflect.construct(target, given.length === 0 ? [clock.now()] : given) as Date,
    apply: () => new before(clock.now()).toString(),
    get: (target, name) => (name === 'now' ? clock.now : Reflect.get(target, name)),
  })
  return () => {
    globalThis.Date = before
  }
}

/** The time a request takes: real time, whatever the world's clock does. */
export function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}
