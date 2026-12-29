// The guided minute, as the specification tells it: the freeze of the radio through a day of the team. Every step
// is done on the control itself, by mouse, finger or keys; Go presses the keys. Its figures are the seed's at that
// moment: story.mounted.test.ts holds them against the page.
import { isApple } from '../../../../ui/shortcuts'
import type { Story } from '../sample'
import { messages } from './messages'
import { german, told } from './told'

type Said = Exclude<keyof typeof messages.en.projects.story, 'goal'>
/** The number of an issue stays on one line: a word joiner behind its hyphen. */
const whole = (text: string): string => text.replace(/([A-Z]-)(?=\d)/g, '$1\u2060')
const say = (key: Said) => (): string => whole(told(`story.${key}`, { keys: isApple() ? '⌘\u00a0Z' : german() ? 'Strg\u00a0Z' : 'Ctrl\u00a0Z' }))
/** A finger holds a card before it carries it, and the timeline is a list. */
const phone = (): boolean => matchMedia('(max-width: 40rem)').matches
const byHand = (key: 'review' | 'hand' | 'undo') => (): string => say(phone() ? `${key}Phone` : key)()

const card = '[data-board-card="FW-214"]'
const fault = 'button[data-load-item="FW-219"]'
const headline = '[data-page="timeline"] .headline'
/** The row of the test lab, which both steps on the timeline are about. */
const lab = { selector: '[data-page="timeline"] [data-lane-row]:has([data-lane-item="ce-lab"])' }
/** A row has left its page. While the page loads it has no rows at all, and nothing has been done yet. */
const without = (page: string, row: string): string => `[data-page="${page}"]:has([data-row]):not(:has([data-row="${row}"]))`

export const story: Story = {
  goal: messages.en.projects.story.goal,
  steps: [
    // Approved by its key it is done, too: then it has left the list.
    { path: '/?item=review:FW-209', target: { action: 'approveReview' }, say: say('approve'), until: { selector: without('today', 'review:FW-209') } },
    // Until the heading names what is in the way next.
    { path: '/issues', target: { selector: '[data-page="issues"] h1 a[href*="FW-214"]' }, say: say('antenna'), wait: true },
    { target: { selector: card }, say: byHand('review'), from: { selector: `[data-board-column="doing"] ${card}` }, keys: ['Space', 'ArrowRight', 'Space'], until: { selector: `[data-board-column="review"] ${card}` } },
    { path: '/workload', target: { selector: fault }, say: byHand('hand'), from: { selector: `[data-load-row="tomasz"][data-load-period="2027-02-08"] ${fault}` }, keys: ['Space', 'ArrowDown', 'ArrowDown', 'Space'], until: { selector: '[data-load-row="jonas"][data-load-period="2027-02-08"] [data-load-item="FW-219"]' } },
    { path: '/cycles/29', target: { selector: '[data-page="cycle"] [data-row="APP-138"] input' }, value: 'true', say: say('tick') },
    // The address holds what is ticked: whatever else was, the figures that are said are those of this one.
    { path: '/cycles/29?out=APP-138', target: { selector: '[data-page="cycle"] h1' }, say: say('forecast'), look: true },
    { target: { action: 'bulkUpdateIssues' }, say: say('move'), until: { selector: without('cycle', 'APP-138') } },
    { path: '/timeline', when: () => !phone(), target: { selector: '[data-lane-item="fw-radio"]' }, say: say('slip'), clear: lab, keys: ['Space', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'Space'], until: { selector: `${headline}[data-short]` } },
    { path: '/timeline?phase=fw-radio', when: phone, target: { action: 'later' }, say: say('slipPhone'), keys: ['Enter', 'Enter', 'Enter'], until: { selector: '.margin[data-short]' } },
    { when: phone, target: { action: 'movePhase' }, say: say('slipSave') },
    // Only the dates of the seed are the ones it speaks of in the end.
    { path: '/timeline', target: { selector: headline }, say: byHand('undo'), clear: lab, keys: ['Mod+z'], until: { selector: `${headline}[data-margin="5"]` } },
    { target: { selector: '.ui-shell-account' }, say: say('yours'), look: true },
  ],
}
