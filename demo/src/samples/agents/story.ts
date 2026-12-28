// The guided minute: decide, watch the agent do it, teach it to do it alone, and prove that it is better before
// it goes live.
import type { Story } from '../sample'

export const story: Story = {
  goal: 'Answer the most urgent request, then teach the agent to do it alone',
  steps: [
    { target: { selector: '[data-booking="58213"] [data-action="setRefundLine"]' }, say: 'Six things wait, the first is due at 10:00. Of 14 refunds one is odd: Erik Sand travelled this morning after all. Leave him out.', path: '/?item=A-322' },
    { target: { selector: '[data-request="A-322"] > footer [data-action="decideRequest"]' }, say: '14 became 13, and the sum followed. The button says exactly what will happen. Pay them.' },
    { target: { selector: 'a[data-item="R-2418"]' }, say: 'The row went from Your turn to Working. For ten seconds Undo takes it back. Open it.' },
    { target: { selector: '[data-run="R-2418"]' }, say: 'The refunds go out one after another. Stop would hold the rest.', look: true },
    { target: { selector: '[data-tool="pay"] label:has([value="alone"])' }, say: 'It asked because of this rule, and nearly every answer was yes. Let it pay alone.', path: '/agents/refunds?tool=pay' },
    { target: { selector: '.draft [data-action="runTest"]' }, say: 'Up to €100.00, and what that would have meant for this morning stands beside it. Nothing is live yet: test the draft on 40 old cases.' },
    { target: { selector: '[data-action="addSuggestion"]' }, say: 'Better on the whole, yet two cases are newly wrong: guests who took the next sailing, like Erik Sand. One sentence repairs it.' },
    { target: { selector: '[data-page="tests.detail"] .ui-page-header [data-variant="primary"]' }, say: 'Nothing is newly wrong now, and it asks 7 times instead of 40. Publish it.' },
    { target: { selector: 'dialog[open] [data-action="publishDraft"]' }, say: 'What changes stands here once more, word by word. From the next run on it works like this.' },
    { target: { selector: '.verdict' }, say: 'Next storm it asks about one booking instead of fourteen. The history of the agent keeps the way back.', look: true },
  ],
}
