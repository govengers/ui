// The steps of R-2334, 12 Nov, 11:08 to 14:52: the checkout tests ran 38 times, €0.72 each, until Jonas stopped it.
import type { Step } from '../model'
import { nov, second } from '../rules/time'
import { stepsFor } from './steps'

/** After which test run it changed the wait time, for how many cents, and to how many milliseconds. */
const changes = new Map([[3, [31, 800]], [7, [22, 1000]], [10, [27, 600]], [13, [25, 1200]], [17, [29, 1500]], [20, [24, 900]], [24, [28, 2000]], [27, [26, 700]], [30, [30, 1800]], [34, [23, 1100]], [36, [29, 2500]]])
/** The runs in which another test failed: those were the misleading ones. */
const passed = new Set([4, 9, 15, 22, 29, 35])

export const loopRun = 'R-2334'
export const loopSteps: Step[] = (() => {
  let at = nov(12, '11:08')
  const given: Parameters<typeof stepsFor>[2][number][] = []
  const push = (step: Omit<(typeof given)[number], 'at'> & { seconds: number }): void => {
    given.push({ at, ...step })
    at += step.seconds * second
  }
  push({ doing: 'Looking at the failing test', done: 'Looked at the failing test', seconds: 412, cents: 41, asked: 'checkout/voucher.test.ts', back: '"pays with a voucher" fails about every third time.' })
  for (let run = 1; run <= 38; run++) {
    const good = passed.has(run)
    push({
      // Pairs of runs that take a little longer and a little less: 252 s on average.
      doing: 'Running the checkout tests', done: 'Ran the checkout tests', seconds: 252 + (run % 2 === 0 ? -1 : 1) * ((Math.ceil(run / 2) * 5) % 13), cents: 72,
      asked: 'suite: checkout', back: good ? '54 of 54 passed.' : '1 of 54 failed: "pays with a voucher"', state: good ? 'done' : 'failed',
    })
    const change = changes.get(run)
    if (change !== undefined) push({ doing: 'Changing the wait time', done: 'Changed the wait time', seconds: 300, cents: change[0]!, asked: `voucher.test.ts, wait ${change[1]} ms`, back: 'Saved.' })
  }
  push({ doing: 'Writing a note', done: 'Wrote a note', seconds: 152, cents: 69, back: '"The wait time is not the cause. The voucher field appears after the price has loaded, and that takes a different time every run."' })
  return stepsFor(loopRun, 'Large', given)
})()
/** What came of a test that failed then and passes today, by what was run: the test waits for the voucher field since 12 Nov, 15:35. */
export const passesNow: Record<string, string> = { 'suite: checkout': '54 of 54 passed.' }
