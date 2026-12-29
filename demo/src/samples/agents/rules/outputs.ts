// The whole of what came back from a step, for the one who wants to see more than its sentence.
import { loopRun } from '../data/loop'
import { calendarTests, checkoutTests, failing, partyOf, passed, unitTests, voucherTests, type OutputLine } from '../data/outputs'
import type { RefundLine, Run, State, Step } from '../model'
import { fareOf } from './fares'
import { euros } from './words'

const linesOf = (state: State, run: Run): readonly RefundLine[] => state.requests.flatMap(({ run: id, body }) => (id === run.id && body.kind === 'payments' ? body.lines : []))
const voucher = voucherTests.indexOf('pays with a voucher') + 1

/** undefined: its sentence says all of it. A step that runs has as much as has arrived. */
export function outputOf(state: State, run: Run, step: Step): OutputLine[] | undefined {
  if (step.asked === 'bun test unit') return passed(unitTests)
  if (step.asked === 'bun test checkout calendar') return passed([...calendarTests, ...checkoutTests])
  if (step.asked === 'bun test checkout') {
    // Taken up again it goes on behind the last one that had passed.
    const from = step.after ?? 0
    if (step.state === 'failed') return failing(checkoutTests, checkoutTests.indexOf('refund of a partly paid order') + 1, ['expected  €30.00 paid back', 'received  RefundTooHigh: €76.10 asked, €30.00 paid', 'checkout/refund.test.ts:48']).slice(from)
    // Interrupted, it has what its own sentence says: "interrupted at 135 of 218".
    const cut = step.state === 'stopped' ? Number(/ (\d+) of /.exec(step.done)?.[1] ?? 0) : checkoutTests.length
    return passed(checkoutTests, step.state === 'running' ? run.progress?.done ?? 0 : cut).slice(from)
  }
  if (run.id === loopRun && step.asked === 'suite: checkout') return step.state === 'failed' ? [...failing(voucherTests, voucher, ['expected  the field "Voucher"', 'received  nothing within the wait time', 'checkout/voucher.test.ts:31']), ...passed(voucherTests).slice(voucher)] : passed(voucherTests)
  if (run.agent !== 'refunds') return undefined
  const lines = linesOf(state, run)
  if (lines.length === 0) return undefined
  const wide = Math.max(...lines.map(({ guest }) => guest.length))
  const row = (line: RefundLine, end: string): OutputLine => ({ text: `${line.id}  ${line.guest.padEnd(wide)}  ${end}` })
  if (step.done === 'Listed its bookings') return lines.map((line) => row(line, partyOf(line)))
  if (step.done === 'Read 14 payments' || step.done === 'Worked out each amount') return lines.map((line) => row(line, euros(fareOf(line.party))))
  return undefined
}
