// The guided minute: decide, then watch the agent do it. The steps about teaching and testing the agent
// (Change this, Test the draft, Add and test, Publish) are added with the views they lead to.
import type { Story } from '../sample'

export const story: Story = {
  goal: 'Answer the most urgent request and watch it being carried out',
  steps: [
    { target: { selector: '[data-booking="58213"] [data-action="setRefundLine"]' }, say: 'Six things wait, the first is due at 10:00. Of 14 refunds one is odd: Erik Sand travelled this morning after all. Leave him out.', path: '/?item=A-322' },
    { target: { selector: '[data-request="A-322"] > footer [data-action="decideRequest"]' }, say: '14 became 13, and the sum followed. The button says exactly what will happen. Pay them.' },
    { target: { selector: 'a[data-item="R-2418"]' }, say: 'The row went from Your turn to Working. For ten seconds Undo takes it back. Open it.' },
    { target: { selector: '[data-run="R-2418"]' }, say: 'The refunds go out one after another. Stop would hold the rest.', look: true },
  ],
}
