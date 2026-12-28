// The guided minute: the pane is approved, Kofi gets his number, Seun is called, and the valid plan is found. Every
// step points at a control of the page by its key; the figures are the state's own at the moment they are read.
import type { Story } from '../sample'
import { waitingCount } from './derive/catchup'
import { messagesAt } from './derive/places'
import { story as texts } from './messages/story'
import { state } from './state'
import { momentOf } from './time'

const german = (): boolean => document.documentElement.lang.startsWith('de')
const figures = {
  waiting: () => String(waitingCount(state, momentOf(Date.now()))),
  until: () => state.messages['r8']!.decision!.until.slice(11, 16),
  replies: () => String(messagesAt(state, { conversation: 'harbour-museum', thread: 'm7' }).length),
}
/** The sentence in the visitor's language, with what stands in braces worked out. */
const say = (key: Exclude<keyof typeof texts.en, 'goal'>) => (): string =>
  texts[german() ? 'de' : 'en'][key].replace(/\{(\w+)\}/g, (_, name: string) => figures[name as keyof typeof figures]())

const open = '[data-pane="main"]'
/** A conversation in Catch up: the button of a row, on a phone the row itself. */
const row = (id: string) => ({ selector: `[data-page="chat.catch-up"] :is([data-row="${id}"] .ui-item__press, a[data-row="${id}"])` })
/** On a phone the search is a view, not a dialog, and shows what was said first. */
const isPhone = (): boolean => matchMedia('(max-width: 48rem)').matches

export const story: Story = {
  goal: texts.en.goal,
  steps: [
    { path: '/catch-up', target: row('m7'), say: say('first') },
    { target: { selector: `${open} [data-lightbox="f5"]` }, say: say('photo') },
    { target: { selector: '.ui-lightbox [data-modal-close]' }, say: say('close') },
    { target: { selector: `${open} [data-message="r8"] [data-answer="approve"]` }, say: say('approve') },
    { target: { selector: `${open} .ui-pane-head [data-action="finishItem"]` }, say: say('done') },
    { path: '/catch-up', target: row('p1'), say: say('row') },
    { target: { field: 'reply' }, value: '1,050 mm, please.', say: say('number') },
    { target: { selector: `${open} [data-composer-send]` }, say: say('send') },
    { target: { selector: `${open} [data-message^="x"][aria-label^="Kofi"]` }, say: say('reads'), wait: true },
    { target: { selector: `${open} [data-message^="x"][aria-label^="Kofi"]` }, say: say('answer'), look: true },
    { path: '/c/harbour-museum', target: { selector: '[data-page="chat.channel"] [data-message="m7"] .outcome' }, say: say('outcome'), look: true },
    { path: '/d/seun', target: { selector: `${open} [data-action="startHuddle"]` }, say: say('call') },
    { path: '/files', target: { action: 'leaveHuddle' }, say: say('leave') },
    { target: { selector: '[data-action="openSearch"], nav a[href*="/search"]' }, say: say('find') },
    { target: { selector: '[name="palette"], [data-page="chat.search"] input[type="search"]' }, value: 'rev D', say: say('type') },
    { target: { selector: '.ui-command-palette [role="option"], [data-page="chat.search"] .ui-item__press' }, say: () => say(isPhone() ? 'validPhone' : 'valid')() },
  ],
}
