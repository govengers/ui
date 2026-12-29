// The settings as a person makes them: each choice is in force at once, shows its price on this morning's
// messages, is read out loud, and can be taken back. And what they are for: a notice on the screen, or none.
import { afterEach, describe, expect, test } from 'bun:test'
import type { Ref } from 'vue'
import { dismiss, toasts } from '../../../../../ui/Toast/toast'
import { leaveChannel } from '../commands/channels'
import { receive, told } from '../commands/receive'
import { rulesOf, setChannelLevel } from '../commands/settings'
import { readPlace } from '../commands/triage'
import { sendMessage } from '../commands/write'
import { state } from '../state'
import type { Showing } from '../../sample'
import { answered, key, labelled, open as openAt, press, said, type, withoutWaiting } from './hands'

withoutWaiting()
afterEach(() => { for (const { id } of [...toasts]) dismiss(id) })
const open = (options: Parameters<typeof openAt>[1] = {}) => openAt('/settings/notifications', options)
type Root = ParentNode
const aloud = (root: Root): string => said(root.querySelector('.aloud'))
const sum = (root: Root): string => said(root.querySelector('.sum'))
/** The groups beside the form, with their counts. */
const groups = (root: Root): string[] => [...root.querySelectorAll('.would .ui-item-list__head')].map(said)
const rows = (root: Root): string[] => [...root.querySelectorAll('.would .ui-item__title')].map(said)
const choice = (root: Root, value: string): HTMLInputElement => root.querySelector<HTMLInputElement>(`input[name="about"][value="${value}"]`)!
const day = (root: Root, nth: number): HTMLInputElement => root.querySelectorAll<HTMLInputElement>('input[name="days"]')[nth - 1]!
async function enter(field: HTMLInputElement, text: string): Promise<void> {
  field.focus()
  await type(field, text)
  await key('Enter', field)
  field.blur()
  await answered()
}

describe('the settings', () => {
  test('are read out loud, and stand beside what they would have done: 5 of 32, 3 at once, 2 held', async () => {
    const { root } = await open()
    expect(root.querySelector('[data-page="chat.notifications"]')).toBeTruthy()
    expect(aloud(root)).toBe('You are told about mentions, decisions and direct messages, Mon to Fri from 07:30 to 17:30. #lunch-friday tells you nothing. What Seun sends you comes at once, at any hour.')
    expect(sum(root)).toBe('5 of 32 messages would have told you')
    expect(groups(root)).toEqual(['At once3', 'Held until 07:302', 'Would not have told you27'])
    expect([...root.querySelectorAll('.would .ui-item__note')].map(said)).toEqual(['always', 'always', 'asks you'])
    // Who is held can be let through; the time stands behind the name, so that every row ends on one edge.
    expect([...root.querySelectorAll('.would .ui-item__action')].map(said).filter(Boolean)).toEqual(['Always let through', 'Always let through', ...Array.from(root.querySelectorAll('.would [data-row^="quiet"]'), () => 'Every message')])
    expect([...root.querySelectorAll('.would time')].map(said)).toEqual(['08:22', '08:23', '08:41', '18:12', '18:36'])
    expect([...root.querySelectorAll('input[name="about"]')].map((radio) => said(radio.closest('label')))).toEqual(['Every message27 of 32', 'Mentions, decisions and direct messages5 of 32', 'Nothing2 of 32'])
  })

  test('every message: 27. Undo brings back what was', async () => {
    const { root } = await open()
    await press(choice(root, 'all'))
    expect(sum(root)).toStartWith('27 of 32')
    expect(aloud(root)).toStartWith('You are told about every message, Mon to Fri')
    await press(labelled(document, 'Undo'))
    expect(sum(root)).toStartWith('5 of 32')
    expect(choice(root, 'addressed').checked).toBe(true)
  })

  test('nothing: 2, both from Seun; without him none, and what waits is in Catch up', async () => {
    const { root } = await open()
    await press(choice(root, 'none'))
    expect(rows(root)).toEqual(['Seun Adeyi08:22', 'Seun Adeyi08:23'])
    expect(toasts.map(({ message }) => message)).toEqual(['You are told nothing, except what Seun sends you'])
    // From Wiebke one person writes, so she is let through; a channel is made louder.
    await press([...root.querySelectorAll<HTMLElement>('.would .ui-item-list__fold')].at(-1))
    expect(labelled(root, 'Always let through: Wiebke Ohm')).toBeTruthy()
    expect(labelled(root, 'Every message in #deliveries')).toBeTruthy()
    expect(aloud(root)).toBe('You are told nothing. What Seun sends you comes at once, at any hour.')
    await press(root.querySelector<HTMLElement>('.rules .ui-token-field button'))
    expect(rulesOf().through).toEqual([])
    expect(sum(root)).toBe('None of 32 messagesYou would find 4 conversations in Catch up.')
  })

  test('who is held can be let through where the row stands', async () => {
    const { root } = await open()
    await press(labelled(root, 'Always let through: Wiebke Ohm'))
    expect(groups(root).slice(0, 2)).toEqual(['At once4', 'Held until 07:301'])
    expect(aloud(root)).toEndWith('What Seun and Wiebke send you comes at once, at any hour.')
  })

  test('a word counts like a mention: "ramp" 9', async () => {
    const { root } = await open()
    await enter(root.querySelector<HTMLInputElement>('input[name="words"]')!, 'Ramp')
    expect(rulesOf().words).toEqual(['ramp'])
    expect(sum(root)).toStartWith('9 of 32')
    expect(aloud(root)).toContain('“ramp” counts like a mention.')
  })

  test('says which words count when only a channel listens to them, and names all that were added at once', async () => {
    const { root } = await open()
    setChannelLevel({ id: 'deliveries', level: 'addressed' })
    await press(choice(root, 'none'))
    expect(toasts.at(-1)?.message).toBe('You are told nothing, except what Seun sends you and what #deliveries tells you')
    const field = root.querySelector<HTMLInputElement>('input[name="words"]')!
    const paste = new Event('paste', { bubbles: true, cancelable: true })
    Object.assign(paste, { clipboardData: { getData: () => 'ramp, pane' } })
    field.focus()
    field.dispatchEvent(paste)
    await answered()
    expect(rulesOf().words).toEqual(['ramp', 'pane'])
    expect(toasts.at(-1)?.message).toBe('“ramp” and “pane” tell you now')
    expect(aloud(root)).toContain('#deliveries tells you what is meant for you, Mon to Fri from 07:30 to 17:30. There “ramp” and “pane” count like a mention.')
  })

  test('a row asks what the message asks, not how it begins', async () => {
    const { root } = await open()
    expect([...root.querySelectorAll('.would .text')].map(said)).toContain('Label centre at 1,050 or 1,150 mm?')
  })

  test('a channel can be louder than the rest, from what one did not hear of, and quiet again', async () => {
    const { root } = await open()
    await press([...root.querySelectorAll<HTMLElement>('.would .ui-item-list__fold')].at(-1))
    await press(labelled(root, 'Every message in #deliveries'))
    expect(sum(root)).toStartWith('8 of 32')
    expect(aloud(root)).toContain('#deliveries tells you every message.')
    await press(labelled(root, 'Take away the rule of #deliveries'))
    expect(sum(root)).toStartWith('5 of 32')
    expect(rulesOf().levels).toEqual({ 'lunch-friday': 'none' })
  })

  test('a channel that is added asks what it may tell you, and changes nothing before', async () => {
    const { root } = await open()
    await press(root.querySelector<HTMLElement>('.own .add button, .own button.add'))
    await press([...document.querySelectorAll<HTMLElement>('[role="option"]')].find((option) => said(option).includes('safety')))
    expect(rulesOf().levels).toEqual({ 'lunch-friday': 'none' })
    expect(said(root.querySelector('[data-channel="safety"]'))).toContain('Choose what it tells you')
    expect(document.activeElement?.closest('[data-channel="safety"]')).toBeTruthy()
    await press(labelled(root, 'Take away the rule of #safety'))
    expect(root.querySelector('[data-channel="safety"]:not(.ui-list-leave-active)')).toBeNull()
  })

  test('what a channel one has left once said is not listed', async () => {
    const { root } = await open()
    setChannelLevel({ id: 'quotes', level: 'none' })
    await answered()
    expect(aloud(root)).toContain('#quotes')
    leaveChannel({ id: 'quotes' })
    await answered()
    expect(aloud(root)).not.toContain('#quotes')
    expect(root.querySelector('[data-channel="quotes"]:not(.ui-list-leave-active)')).toBeNull()
  })

  test('hours the server does not take do not stay in the field', async () => {
    const { root, context } = await open()
    ;(context.show as Ref<Showing>).value = 'refuse'
    const to = root.querySelector<HTMLInputElement>('input[name="to"]')!
    await enter(to, '20')
    expect(rulesOf().hours).toEqual(['07:30', '17:30'])
    expect(to.value).toBe('17:30')
  })

  test('hours that end before they begin are said at the field and change nothing', async () => {
    const { root } = await open()
    const to = root.querySelector<HTMLInputElement>('input[name="to"]')!
    await enter(to, '7')
    expect(said(root.querySelector('.when'))).toContain('The end has to be after the beginning.')
    expect(rulesOf().hours).toEqual(['07:30', '17:30'])
    await enter(to, '20')
    expect(rulesOf().hours).toEqual(['07:30', '20:00'])
    expect(groups(root)[0]).toBe('At once5')
  })

  test('the last day stays, and says how to hear nothing', async () => {
    const { root } = await open()
    for (const nth of [1, 2, 3, 4]) await press(day(root, nth))
    expect(aloud(root)).toContain('Fri from 07:30 to 17:30')
    expect(groups(root)[1]).toBe('Held until Fri 22 Jan 07:303')
    await press(day(root, 5))
    expect(rulesOf().days).toEqual([5])
    expect(day(root, 5).checked).toBe(true)
    expect(said(root.querySelector('.when'))).toContain('At least one day is needed.')
  })

  test('a pause says until when, and ends by one press: half an hour, an hour, or until the hours begin again', async () => {
    const { root } = await open()
    const pauses = (): string[] => [...root.querySelectorAll('main [role="menuitem"]')].map(said).filter((text) => text.startsWith('Until'))
    expect(pauses()).toEqual(['Until 09:22', 'Until 09:52', 'Until tomorrow at 07:30'])
    // Who works on Fridays only is left alone until Friday.
    for (const nth of [1, 2, 3, 4]) await press(day(root, nth))
    expect(pauses().at(-1)).toBe('Until Fri 22 Jan 07:30')
    for (const nth of [1, 2, 3, 4]) await press(day(root, nth))
    await press([...root.querySelectorAll<HTMLElement>('main [role="menuitem"]')].find((item) => said(item) === 'Until tomorrow at 07:30'))
    expect(said(root.querySelector('main .ui-banner'))).toContain('Paused until tomorrow at 07:30.')
    await press(labelled(root.querySelector('main')!, 'Resume'))
    expect(rulesOf().pausedUntil).toBeUndefined()
    expect(root.querySelector('main .ui-banner')).toBeNull()
  })

  test('without messages there is nothing to show an effect on, and no prices', async () => {
    const { root } = await open({ show: 'empty' })
    expect(said(root.querySelector('.would'))).toContain('Nothing was written')
    expect(said(root.querySelector('fieldset'))).not.toContain(' of ')
  })
})

describe('a notice', () => {
  const shown = (): string[] => toasts.map(({ message, detail }) => `${message}: ${detail ?? ''}`)
  const arrives = async (from: string, where: string, text: string): Promise<void> => { receive({ in: where, from, text }); await answered() }

  test('comes for what the settings let through, and leads to the message', async () => {
    const { router } = await openAt('/channels')
    await arrives('luc', 'deliveries', 'Van 1 is next.')
    expect(shown()).toEqual([])
    await arrives('luc', 'deliveries', '@Ines, can you sign for the crates?')
    expect(shown()).toEqual(['Luc Ferrand in #deliveries: @Ines, can you sign for the crates?'])
    await press(labelled(document, 'Open'))
    expect(router.currentRoute.value.path).toBe('/c/deliveries')
    expect(router.currentRoute.value.query['m']).toBeTruthy()
  })
  test('says at any hour that a message of one\'s own was not taken, and leads to it', async () => {
    // Files is loaded by then: one is there before the server has answered.
    const { router, context } = await openAt('/files')
    await router.push('/c/deliveries')
    await answered()
    state.rules[state.me] = { ...rulesOf(), pausedUntil: '2027-01-19T12:00:00.000' }
    ;(context.show as Ref<Showing>).value = 'refuse'
    const { sending } = sendMessage({ place: { conversation: 'deliveries' }, text: 'Ramp 2 is free.' })
    await router.push('/files')
    await sending
    await answered()
    expect(shown()).toEqual(['Not sent to #deliveries: Ramp 2 is free.'])
    expect(toasts[0]!.variant).toBe('danger')
  })
  test('comes at once with the answer of somebody who is let through, also from where nothing is told', async () => {
    await openAt('/files')
    state.rules[state.me] = { ...rulesOf(), about: 'none', through: ['hanne'], hours: ['10:00', '17:30'] }
    const { id } = sendMessage({ place: { conversation: 'hanne' }, text: '', decision: { title: 'Pay the lifter?', values: [], of: 'hanne', until: '2027-01-19T12:00:00.000', status: 'open' } })
    told(id, 'answered')
    await answered()
    expect(shown()).toEqual(['Hanne Sorby: Pay the lifter?'])
  })
  test('has a short message whole, and the beginning of a long one', async () => {
    await openAt('/channels')
    await arrives('seun', 'seun', 'They agreed. Thursday, 16:00.')
    await arrives('petra', 'petra', 'The carrier takes the pane back on Friday. They want the photographs of the crate and of both cracks, and the paper that Luc signed at the ramp.')
    expect(shown().sort()).toEqual(['Petra Halloran: The carrier takes the pane back on Friday. They want the photographs of the crate and of both cracks, and …', 'Seun Adeyi: They agreed. Thursday, 16:00.'])
  })
  test('waits outside the hours: one when they begin, for all that came and was not read by then', async () => {
    const { router, context } = await openAt('/channels')
    state.rules[state.me] = { ...rulesOf(), hours: ['09:00', '17:30'], through: [] }
    await arrives('luc', 'deliveries', '@Ines, can you sign for the crates?')
    await arrives('seun', 'seun', 'They agreed.')
    await arrives('petra', 'petra', 'Call me.')
    readPlace({ conversation: 'petra' })
    expect(shown()).toEqual([])
    context.clock.set(new Date('2027-01-19T08:59:30').getTime())
    await answered()
    expect(shown()).toEqual([])
    // The hours one gives oneself begin at once.
    state.rules[state.me] = { ...rulesOf(), hours: ['08:30', '17:30'] }
    await answered()
    expect(shown()).toEqual(['2 messages came outside your hours: #deliveries and Seun Adeyi'])
    await press(labelled(document, 'Open'))
    expect(router.currentRoute.value.path).toBe('/catch-up')
  })
  test('does not come for what stands on the screen, nor while one has a pause', async () => {
    await openAt('/c/deliveries')
    await arrives('luc', 'deliveries', '@Ines, the crates are here.')
    expect(shown()).toEqual([])
    state.rules[state.me] = { ...rulesOf(), pausedUntil: '2027-01-19T12:00:00.000' }
    await arrives('seun', 'seun', 'Are you there?')
    expect(shown()).toEqual([])
  })
})
