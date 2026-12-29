// The guided minute, from an invoice that asks for too much to the record of a destruction. Every step
// is a press on the real control and works without the guide as well. Where pile, page and decision do
// not all stand beside each other, a step more opens what is not on the screen.
import { useSample, type Story, type StoryStep } from '../sample'
import { room as beside } from './desk/panes'
import { story as texts } from './messages/story'
import { dayOf } from './model/time'
import type { Tables } from './model/types'
import { roomIn, widthOf, type Room } from './parts/panes'
import { isDue } from './rules/retention'
import type { Shown } from './world/shown'

type Text = keyof typeof texts.en
const told = (key: Text, named: () => Record<string, string> = () => ({})) => (): string => {
  const values = named()
  return texts[document.documentElement.lang === 'de' ? 'de' : 'en'][key].replace(/\{(\w+)\}/g, (hole, name: string) => values[name] ?? hole)
}
/** So many can be destroyed: what the last question asks for. */
function due(): string {
  const { clock, engine } = useSample<Tables, Shown>()
  const today = dayOf(clock.now())
  return String(engine.store.tables.documents.filter((document) => document.folder !== null && document.trashedAt === null && document.hold === null && isDue(document, today)).length)
}

const invoice = '/desk?doc=DOC-1187'
/** What can be done with this one: whoever has opened another one meanwhile does not send that back, or file it. */
const about = (id: string, target: string): string => `[data-page="desk"] [data-document="${id}"] ${target}`
/** Px of its own from which Diff has a list of the changes beside its two sides; the page may have a scroll bar where this one has none. */
const listBeside = 960 + 16
/** What a page in this area leaves for it: every look has its own margin. */
function withinMargins(area: Element | null): number {
  const page = area?.querySelector('.ui-page')
  return (area?.clientWidth ?? 0) - 2 * (page ? parseFloat(getComputedStyle(page).paddingTop) || 0 : 0)
}
const lease = '/documents/DOC-0412/compare?from=3&to=4'
/** Among all documents: there it is found also by whoever has chosen another folder than the one proposed. */
const receiver = '/library?item=DOC-1192'

const step = (target: string, text: Text, more: Partial<StoryStep> = {}): StoryStep => ({ target: { selector: target }, say: told(text), ...more })
const withDue = (each: StoryStep, text: Text): StoryStep => ({ ...each, say: told(text, () => ({ n: due() })) })
/** The nth change in the list beside the text. */
const change = (n: number): string => `[data-page="compare"] .ui-diff__list li:nth-child(${n}) button`
const desk = (target: string): string => `[data-page="desk"] ${target}`

function read(area: Element | null): StoryStep[] {
  const width = widthOf(area)
  const place: Room = roomIn(width, beside)
  const phone = place === 'narrow'
  /** Without the list one goes from change to change with the arrow. */
  const listed = width === 0 || withinMargins(area) >= listBeside
  return [
    ...(phone ? [step(desk('.finding'), 'invoicePhone', { path: invoice })] : [step(desk('.ui-check[data-state="warning"]'), 'invoice', { path: invoice, look: true })]),
    step('.asked .ui-checklist .place', 'line'),
    // The line itself before the question what to do about it.
    step(desk('.ui-page-sheet [data-mark="line-4"]'), 'billed', { look: true }),
    step(about('DOC-1187', '[data-action="sendBackDocument"]'), 'sendBack'),
    step('dialog [data-action="sendBackDocument"]', 'send'),
    // Nobody is asked to approve what the guide has not shown: beside the text all five changes stand in a list, on a phone before it.
    ...(phone
      ? [step(desk('.finding'), 'changes'), step('.asked a[href*="/compare"]', 'compare')]
      : [step('.asked a[href*="/compare"]', 'changes')]),
    ...(listed
      ? [step(change(4), 'rent', { path: lease }), step(change(5), 'option'), step('[data-page="compare"] [data-action="approveDocument"]', 'approve')]
      : [step('[data-page="compare"] .ui-diff-steps > :last-child', 'rentPhone', { path: lease }), step('[data-page="compare"] [data-action="approveDocument"]', 'approvePhone')]),
    // On a phone the message lies where the next document stands: it is read first, and gone when the guide goes on.
    ...(place === 'medium' ? [step(desk('.ui-pane-head__actions [aria-haspopup]'), 'pile', { path: '/desk' }), step(desk('[data-row="DOC-1192"] .ui-item__press'), 'receiver')] : [...(phone ? [step('[data-toast]', 'approved', { path: '/desk', look: true })] : []), step(desk('[data-row="DOC-1192"] .ui-item__press'), phone ? 'scanned' : 'marta', { path: '/desk' })]),
    ...(phone ? [step(desk('.documents-bar [data-action="fileDocument"]'), 'scan')] : []),
    step(about('DOC-1192', phone ? 'dialog [data-action="fileDocument"]' : '[data-action="fileDocument"]'), 'file'),
    // Nobody has to press the link in the message: it is gone after ten seconds. On a phone the next form lies over the areas.
    ...(phone ? [step('.ui-toast__message a', 'filing', { wait: true })] : [step('nav a[href*="/library"]', 'filed')]),
    // In a list on a phone it would lie behind the areas.
    phone ? step('[data-page="document"] .ui-page-header', 'filedPhone', { path: '/documents/DOC-1192', look: true }) : step('[data-page="library"] [data-key="DOC-1192"]', 'row', { path: receiver, look: true }),
    ...(phone ? [withDue(step('[data-page="retention"] .ui-action-bar [data-action="destroyDocuments"]', 'destroyPhone', { path: '/retention' }), 'destroyPhone')] : [withDue(step('nav a[href*="/retention"]', 'retention'), 'retention'), step('[data-page="retention"] .ui-action-bar [data-action="destroyDocuments"]', 'destroy', { path: '/retention' })]),
    { ...withDue(step('dialog [name="confirm"]', 'number'), 'number'), get value() { return due() } },
    step('dialog [data-action="destroyDocuments"]', 'sure'),
    step('[data-page="retention"] .after .words', 'gone', { wait: true }),
    step('[data-page="retention"] .after a.ui-button', 'record'),
    step('[data-page="document"] .ui-page-sheet', 'end', { look: true }),
  ]
}

export const story: Story = {
  goal: texts.en.goal,
  get steps() { return read(document.querySelector('main')) },
}
