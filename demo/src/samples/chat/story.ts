// The guided minute: the pane is approved, Kofi gets his number, Seun is called, and the valid plan is found. Every
// step points at a control of the page by its key; the figures are the state's own at the moment they are read.
import type { Story } from '../sample'
import { waitingCount } from './derive/catchup'
import { messagesAt } from './derive/places'
import { story as texts } from './messages/story'
import { state } from './state'
import { tight } from './room'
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
/** What is done in a conversation is done in the one the sentence names, whichever the visitor has opened meanwhile. */
const at = (place: string): string => `${open} [data-place="${place}"]`
/** A conversation in Catch up: the button of a row, on a phone the row itself. */
const row = (id: string) => ({ selector: `[data-page="chat.catch-up"] :is([data-row="${id}"] .ui-item__press, a[data-row="${id}"])` })
/** On a phone an open conversation covers the list and the tabs: there the story leads on by itself, and looks for the plan among the files. */
const isPhone = (): boolean => matchMedia('(max-width: 48rem)').matches
const desk = (): boolean => !isPhone()
/** The conversation beside the list has room for its Buttons; else calling is in its menu, and the story goes to the conversation itself. */
const roomy = (): boolean => { const width = document.querySelector(`[data-page="chat.catch-up"] ${open}`)?.clientWidth || Infinity; return desk() && width >= tight * parseFloat(getComputedStyle(document.documentElement).fontSize || '16') }
const files = '[data-page="chat.files"]'

export const story: Story = {
  goal: texts.en.goal,
  steps: [
    { path: '/catch-up', target: row('m7'), say: say('first') },
    { target: { selector: `${at('m7')} [data-lightbox="f5"]` }, say: say('photo') },
    { target: { selector: '.ui-lightbox [data-modal-close]' }, say: say('close') },
    { target: { selector: `${open} [data-message="r8"] [data-answer="approve"]` }, say: say('approve') },
    { target: { selector: `${at('m7')} .ui-pane-head [data-action="finishItem"]` }, say: say('done') },
    { when: roomy, target: { selector: `${at('seun')} [data-action="startHuddle"]` }, say: say('call') },
    { when: () => !roomy(), path: '/d/seun', target: { selector: `${at('seun')} [data-action="startHuddle"]` }, say: say('call') },
    { target: { selector: '[data-huddle="running"]' }, say: say('rings'), wait: true },
    { when: desk, target: { selector: 'nav a[href*="/files"]' }, say: say('files') },
    { path: '/files', target: { action: 'leaveHuddle' }, say: say('leave') },
    { path: '/catch-up', target: row('p1'), say: say('row') },
    { target: { selector: `${at('p1')} textarea[name="reply"]` }, value: '1,050 mm, please.', say: say('number') },
    { target: { selector: `${at('p1')} [data-composer-send]` }, say: say('send') },
    { target: { selector: `${open} [data-message^="x"][aria-label^="Kofi"]` }, say: say('reads'), wait: true },
    { when: isPhone, target: { selector: `${open} [data-message^="x"][aria-label^="Kofi"]` }, say: say('answer'), look: true },
    { when: desk, target: { selector: '[data-region="conversations"] a[data-drag-item="harbour-museum"]' }, say: say('channel') },
    { path: '/c/harbour-museum', target: { selector: '[data-page="chat.channel"] [data-message="m7"] .outcome' }, say: say('outcome'), look: true },
    { when: desk, target: { action: 'openSearch' }, say: say('find') },
    { when: desk, target: { field: 'palette' }, value: 'rev D', say: say('type') },
    // With Enter from the field, as one does it, or by a press.
    { when: desk, target: { selector: '.ui-command-palette [role="option"][data-record="files:f1"]' }, say: say('valid'), until: { selector: '[data-page="chat.channel"] [data-message="m1"][aria-current="true"]' } },
    { when: isPhone, path: '/files', target: { selector: `${files} input[type="search"]` }, value: 'rev D', say: say('typePhone') },
    { when: isPhone, target: { selector: `${files} [data-lightbox="f1"]` }, say: say('validPhone') },
  ],
}
