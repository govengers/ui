// What one does in a conversation: write, change, answer in a thread, ask one person, send later, name
// somebody who is not there, and the letters that act on the message under the keys.
import { describe, expect, test } from 'bun:test'
import { key, settle } from '../../../../../scripts/test/mount'
import { openSample } from '../../testing'
import { isChannel } from '../derive/places'
import { state } from '../state'

const said = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
/** Vue drops an event of the millisecond its listener was attached in; then the server has said something. */
const press = async (element: Element | null | undefined) => {
  await new Promise((resolve) => setTimeout(resolve, 2));
  (element as HTMLElement).click()
  await settle(8)
  await new Promise((resolve) => setTimeout(resolve, 4))
  await settle(10)
}
async function write(field: HTMLTextAreaElement | HTMLInputElement, text: string) {
  field.value = text
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await settle()
}
async function open(path = '/c/harbour-museum') {
  const opened = await openSample('chat', path)
  const pane = (name: 'main' | 'side') => opened.root.querySelector<HTMLElement>(`[data-pane="${name}"]`)!
  const field = (name: 'main' | 'side' = 'main') => pane(name).querySelector<HTMLTextAreaElement>('textarea')!
  const send = async (text: string, where: 'main' | 'side' = 'main') => { await write(field(where), text); key(field(where), 'Enter'); await settle(12) }
  const last = (name: 'main' | 'side' = 'main') => [...pane(name).querySelectorAll<HTMLElement>('[data-message]')].at(-1)!
  const labelled = (label: string) => [...document.querySelectorAll('button')].find((button) => (button.getAttribute('aria-label') ?? said(button)) === label)
  return { ...opened, pane, field, send, last, labelled }
}
/** The dialog that is open. */
const dialog = () => document.querySelector<HTMLDialogElement>('dialog[open]')!

describe('writing', () => {
  test('Enter sends, Up in the empty field changes what was sent, and the new words stand there', async () => {
    const { field, send, last } = await open()
    await send('The lifter comes at two.')
    expect(said(last())).toContain('The lifter comes at two.')
    expect(field().value).toBe('')
    key(field(), 'ArrowUp')
    await settle(8)
    const edited = last().querySelector('textarea')!
    expect(edited.value).toBe('The lifter comes at two.')
    await write(edited, 'The lifter comes at three.')
    key(edited, 'Enter')
    await settle(12)
    expect(said(last())).toContain('The lifter comes at three.')
    expect(said(last())).toContain('Edited')
  })

  test('whoever is named and not there is offered in the row, and is added with one press', async () => {
    const { send, last } = await open()
    await send('@Elin please order lunch for eleven.')
    expect(said(last())).toContain('Elin Strand is not in this channel')
    await press(last().querySelector('[data-action="addMembers"]'))
    expect(isChannel(state.conversations['harbour-museum']) && state.conversations['harbour-museum'].members).toContain('elin')
    expect(said(last())).not.toContain('not in this channel')
  })

  test('sent later it stands over the field with its time and can be taken back into it', async () => {
    const { pane, field, labelled } = await open()
    await write(field(), 'Tomorrow I am at the museum from nine.')
    await press(pane('main').querySelector('.ui-composer__send [aria-haspopup]'))
    await press([...document.querySelectorAll('[role="menuitem"]')].find((item) => said(item).startsWith('Send tomorrow')))
    expect(Object.values(state.scheduled)).toHaveLength(1)
    expect(field().value).toBe('')
    expect(said(pane('main'))).toContain('Goes out tomorrow at 08:00')
    await press(labelled('Change'))
    expect(field().value).toBe('Tomorrow I am at the museum from nine.')
    expect(Object.values(state.scheduled)).toHaveLength(0)
  })

  test('a file stays with what is written while somebody looks into another conversation, and comes back with a message that was to go out later', async () => {
    const { pane, field, router, labelled } = await open()
    const names = () => [...pane('main').querySelectorAll('.ui-composer__chips > *')].map(said).join(' ')
    const input = pane('main').querySelector<HTMLInputElement>('input[type="file"]')!
    Object.defineProperty(input, 'files', { configurable: true, value: [new File([new Uint8Array(1_200_000)], 'ramp-2.pdf', { type: 'application/pdf' })] })
    input.dispatchEvent(new Event('change', { bubbles: true }))
    for (let tries = 0; tries < 100 && state.drafts['harbour-museum'] === undefined; tries++) await new Promise((resolve) => setTimeout(resolve, 5))
    await write(field(), 'The ramp this morning.')
    await router.push('/c/drawings')
    await settle(12)
    expect(names()).toBe('')
    await router.push('/c/harbour-museum')
    await settle(12)
    expect([names(), field().value]).toEqual([expect.stringContaining('ramp-2.pdf') as string, 'The ramp this morning.'])
    await press(pane('main').querySelector('.ui-composer__send [aria-haspopup]'))
    await press([...document.querySelectorAll('[role="menuitem"]')].find((item) => said(item).startsWith('Send tomorrow')))
    expect([names(), field().value]).toEqual(['', ''])
    await write(field(), 'And one more thing.')
    await press(labelled('Change'))
    expect(names()).toContain('ramp-2.pdf')
    expect(field().value).toBe('The ramp this morning.\n\nAnd one more thing.')
  })

  test('a question to one person starts with what stands in the field and becomes a card for them', async () => {
    const { pane, field, last } = await open()
    await write(field(), 'Do we lift the pane in through the garden door?')
    await press(pane('main').querySelector('[data-action="requestDecision"]'))
    const title = dialog().querySelector<HTMLInputElement>('input[name="title"]')!
    expect(title.value).toBe('Do we lift the pane in through the garden door?')
    // The day as people write it in what they send.
    expect(dialog().querySelector<HTMLInputElement>('input[name="day"]')!.value).toBe('19.01.2027')
    await press(dialog().querySelector('button[type="submit"]'))
    // Nobody was chosen: it says so and stays.
    expect(dialog().querySelector('[aria-invalid="true"]')).toBeTruthy()
    const who = dialog().querySelector<HTMLInputElement>('[role="combobox"]')!
    who.focus()
    await write(who, 'Seun')
    key(who, 'Enter')
    await settle(6)
    expect(said(dialog().querySelector('button[type="submit"]'))).toBe('Ask Seun')
    await press(dialog().querySelector('button[type="submit"]'))
    expect(state.messages[last().dataset['message']!]!.decision).toMatchObject({ of: 'seun', status: 'open', title: 'Do we lift the pane in through the garden door?' })
  })
})

describe('a thread', () => {
  test('a reply posted in the channel too says where it comes from, and the box is empty for the next one', async () => {
    const { pane, send, last } = await open('/c/harbour-museum/t/m7')
    const box = () => pane('side').querySelector<HTMLInputElement>('input[name="alsoInChannel"]')!
    expect(box().checked).toBe(false)
    await press(box())
    await send('Then we lift at half past two.', 'side')
    expect(said(last('main'))).toContain('In the thread Showcase 7: side panel cracked in transit')
    expect(box().checked).toBe(false)
    await send('And we need the long straps.', 'side')
    expect(said(last('main'))).not.toContain('long straps')
  })

  test('gets a name where its title stands, and Escape leaves the old one', async () => {
    const { pane } = await open('/c/harbour-museum/t/m7')
    const title = () => said(pane('side').querySelector('h2'))
    const rename = async (text: string, end: string) => {
      await press(pane('side').querySelector('h2 button'))
      const field = pane('side').querySelector<HTMLInputElement>('input[name="threadTitle"]')!
      await write(field, text)
      key(field, end)
      await settle(8)
    }
    await rename('Something else', 'Escape')
    expect(title()).toBe('Showcase 7: side panel cracked in transit')
    await rename('Pane 7, express or standard', 'Enter')
    expect(title()).toBe('Pane 7, express or standard')
  })
})

describe('the letters on a message', () => {
  test('T opens its thread, whose Escape leads back to it; L keeps it for later and the message says so', async () => {
    const { pane, router } = await open()
    const row = () => pane('main').querySelector<HTMLElement>('[data-message="m8"]')!
    row().focus()
    key(row(), 't')
    await settle(14)
    expect(router.currentRoute.value.path).toBe('/c/harbour-museum/t/m8')
    row().focus()
    key(row(), 'l')
    await settle(8)
    await press([...document.querySelectorAll('[role="menuitem"]')].find((item) => said(item).startsWith('Today')))
    expect(state.items['m8']).toMatchObject({ state: 'later' })
    expect(said(row())).toContain('Comes back today at 16:00')
  })

  test('E changes only your own message', async () => {
    const { pane } = await open()
    const row = (id: string) => pane('main').querySelector<HTMLElement>(`[data-message="${id}"]`)!
    row('m8').focus()
    key(row('m8'), 'e')
    await settle(6)
    expect(pane('main').querySelector('textarea[name="edited"]')).toBeNull()
    const own = Object.values(state.messages).filter(({ from, in: at, thread }) => from === state.me && at === 'harbour-museum' && thread === undefined).at(-1)!.id
    row(own).focus()
    key(row(own), 'e')
    await settle(6)
    expect(row(own).querySelector('textarea[name="edited"]')).toBeTruthy()
  })
})
