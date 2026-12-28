// The guided minute, as the specification tells it: the freeze of the radio through a day of the team. Every step
// is done on the control itself, by mouse, finger or keys; Go presses the keys. Its figures are the seed's at that
// moment: story.mounted.test.ts holds them against the page.
import { isApple } from '../../../../ui/shortcuts'
import type { Story } from '../sample'
import { messages } from './messages'

type Said = Exclude<keyof typeof messages.en.projects.story, 'goal'>
const texts = () => messages[document.documentElement.lang.startsWith('de') ? 'de' : 'en'].projects.story
const say = (key: Said) => (): string => texts()[key].replace('{keys}', isApple() ? '⌘ Z' : texts() === messages.de.projects.story ? 'Strg Z' : 'Ctrl Z')
/** A finger holds a card before it carries it, and the timeline is a list. */
const phone = (): boolean => matchMedia('(max-width: 40rem)').matches
const byHand = (key: 'review' | 'hand' | 'undo') => (): string => say(phone() ? `${key}Phone` : key)()

const card = '[data-board-card="FW-214"]'
const headline = '[data-page="timeline"] .headline'

export const story: Story = {
  goal: messages.en.projects.story.goal,
  steps: [
    { path: '/?item=review:FW-209', target: { action: 'approveReview' }, say: say('approve') },
    // Until the heading names what is in the way next.
    { path: '/issues', target: { selector: '[data-page="issues"] h1 a[href*="FW-214"]' }, say: say('antenna'), wait: true },
    { target: { selector: card }, say: byHand('review'), keys: ['Space', 'ArrowRight', 'Space'], until: { selector: `[data-board-column="review"] ${card}` } },
    { path: '/workload', target: { selector: 'button[data-load-item="FW-219"]' }, say: byHand('hand'), keys: ['Space', 'ArrowDown', 'ArrowDown', 'Space'], until: { selector: 'tr[data-load-row="jonas"] [data-load-item="FW-219"]' } },
    { path: '/cycles/29', target: { selector: '[data-page="cycle"] [data-row="APP-138"] input' }, value: 'true', say: say('tick') },
    { target: { action: 'bulkUpdateIssues' }, say: say('move') },
    { target: { selector: '[data-page="cycle"] h1' }, say: say('forecast'), look: true },
    { path: '/timeline', when: () => !phone(), target: { selector: '[data-lane-item="fw-radio"]' }, say: say('slip'), keys: ['Space', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'Space'], until: { selector: `${headline}[data-short]` } },
    { path: '/timeline?phase=fw-radio', when: phone, target: { action: 'later' }, say: say('slipPhone'), keys: ['Enter', 'Enter', 'Enter'], until: { selector: '.margin[data-short]' } },
    { when: phone, target: { action: 'movePhase' }, say: say('slipSave') },
    { path: '/timeline', target: { selector: headline }, say: byHand('undo'), keys: ['Mod+z'], until: { selector: `${headline}:not([data-short])` } },
    { target: { selector: '.ui-shell-account' }, say: say('yours'), look: true },
  ],
}
