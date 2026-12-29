// A conversation with one person: who that is stands beside it, a first message says what to write, and one
// that would come outside their hours can go out when they begin.
import { describe, expect, test } from 'bun:test'
import { settle } from '../../../../../scripts/test/mount'
import { openSample } from '../../testing'
import { state } from '../state'

const open = (path: string, options: Parameters<typeof openSample>[2] = {}) => openSample('chat', path, options)
const said = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const field = (root: ParentNode): HTMLTextAreaElement => root.querySelector<HTMLTextAreaElement>('main textarea[name=message]')!
async function write(root: ParentNode, text: string): Promise<void> {
  field(root).value = text
  field(root).dispatchEvent(new Event('input', { bubbles: true }))
  await settle(8)
}

describe('a direct conversation', () => {
  test('has beside it when the person works, what they wrote and the files of the two', async () => {
    const { root } = await open('/d/seun')
    expect(root.querySelector('[data-page="chat.direct"]')).toBeTruthy()
    const side = root.querySelector('[data-pane=side]')!
    expect(said(side.querySelector('h2'))).toBe('About Seun')
    expect(said(side)).toContain('07:00 to 16:00')
    expect(said(side)).toContain('gallery-2-morning.webp')
    expect(side.querySelector('a[href$="/search?from=seun"]')).toBeTruthy()
  })

  test('says first what they wait for elsewhere, and leads to the message that asks', async () => {
    const { root, router } = await open('/d/petra')
    const part = [...root.querySelectorAll('[data-pane=side] section')].find((each) => said(each.querySelector('h3')) === 'Threads with Petra')!
    const first = part.querySelector<HTMLElement>('a')!
    expect(said(first)).toBe('Showcase 7: side panel cracked in transitAsks you to approve 1,840.00 EUR by 10:00')
    await new Promise((resolve) => setTimeout(resolve, 2))
    first.click()
    await settle(12)
    expect(router.currentRoute.value.path).toBe('/c/harbour-museum/t/m7')
  })

  test('says once whether somebody is there, and which channels only of a guest', async () => {
    const side = async (path: string): Promise<string> => said((await open(path)).root.querySelector('[data-pane=side]'))
    expect(await side('/d/seun')).not.toContain('Channels you share')
    expect(await side('/d/wiebke')).toContain('Channels you share')
  })

  test('with several people has a line for each', async () => {
    const group = async () => {
      const { root, router } = await open('/')
      const several = Object.values(state.conversations).find((each) => each.kind === 'direct' && each.people.length > 1)!
      await router.push(`/d/${several.id}`)
      await settle(12)
      return root
    }
    const rows = [...(await group()).querySelectorAll('[data-pane=side] .about > ul > li')]
    expect(rows.map((row) => said(row.querySelector('.name')))).toEqual(['Seun Adeyi', 'Tobias Renk', 'Luc Ferrand'])
  })

  test('says when the other one begins, and sends a message then', async () => {
    const { root } = await open('/d/matteo')
    const hint = (): string => said(root.querySelector('main .off'))
    expect(hint()).toContain('Matteo')
    expect(root.querySelector('main .off button')).toBeNull()
    await write(root, 'Can the rollers wait until Friday?')
    const before = Object.keys(state.messages).length
    root.querySelector<HTMLElement>('main .off [data-action=scheduleMessage]')!.click()
    await settle(12)
    expect(field(root).value).toBe('')
    expect(Object.keys(state.messages)).toHaveLength(before)
    expect(Object.values(state.scheduled).map(({ text }) => text)).toContain('Can the rollers wait until Friday?')
  })

  test('says nothing about hours while the other one works', async () => {
    const { root } = await open('/d/seun')
    await write(root, 'Yes, five minutes.')
    expect(root.querySelector('main .off')).toBeNull()
  })

  test('that is new shows who that is and what a first message should say', async () => {
    const { root, router } = await open('/')
    const { openDirect } = await import('../commands/channels')
    const stranger = Object.values(state.people).find(({ id }) => id !== state.me && !Object.values(state.conversations).some((each) => each.kind === 'direct' && each.people.length === 1 && each.people[0] === id))!
    await router.push(`/d/${openDirect({ people: [stranger.id] }).id}`)
    await settle(12)
    expect(said(root.querySelector('main .first h2'))).toBe(stranger.name)
    expect(said(root.querySelector('main .first'))).toContain(stranger.role)
    expect(field(root).labels[0]?.textContent?.trim() ?? field(root).getAttribute('aria-label')).toBe(`Message ${stranger.name}`)
  })
})
