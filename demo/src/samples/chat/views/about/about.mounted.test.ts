// Beside a channel: what was settled in it, what is pinned, its files and people, and how it is set up.
import { describe, expect, test } from 'bun:test'
import { key, settle } from '../../../../../../scripts/test/mount'
import { openSample } from '../../../testing'
import { requestDecision } from '../../commands/decide'
import { state } from '../../state'
import { on } from '../../time'

const said = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const open = async (path = '/c/harbour-museum') => {
  const opened = await openSample('chat', path)
  const pane = () => opened.root.querySelector<HTMLElement>('[data-pane="side"]')!
  const part = (title: string) => [...pane().querySelectorAll('section')].find((section) => said(section.querySelector('h3')).startsWith(title))
  return { ...opened, pane, part }
}
/** Vue drops an event of the millisecond its listener was attached in; then the server has said something. */
const press = async (element: Element | null | undefined) => {
  await new Promise((resolve) => setTimeout(resolve, 2));
  (element as HTMLElement).click()
  await settle(8)
  await new Promise((resolve) => setTimeout(resolve, 4))
  await settle(10)
}

describe('beside a channel', () => {
  test('stands what waits for an answer first, then what was settled, each leading to its message', async () => {
    const { root, part } = await open()
    // What waits for you stands once, under the head of the channel.
    const urgent = root.querySelector('.urgent')!
    expect(said(urgent)).toContain('Order the pane for showcase 7, express')
    expect(urgent.querySelector('a')!.getAttribute('href')).toContain('/c/harbour-museum/t/m7')
    requestDecision({ place: { conversation: 'harbour-museum' }, decision: { title: 'Order shims', values: [], of: 'tobias', until: on(19, '12:00') } })
    for (let tries = 0; tries < 100 && !said(part('Where it stands')).includes('Order shims'); tries++) await new Promise((resolve) => setTimeout(resolve, 5))
    const rows = [...part('Where it stands')!.querySelectorAll('li')].map(said)
    expect(rows[0]).toBe('Order shimsTobias Renk answers by 12:00')
    expect(rows.length).toBeGreaterThan(1)
    expect(rows.join(' ')).not.toContain('express')
  })

  test('an answered question moves from what is open to what was settled', async () => {
    const { root, router, part } = await open('/c/harbour-museum/t/m7')
    await press(root.querySelector<HTMLElement>('[data-pane="side"] [data-answer="approve"]'))
    // Money waits for the server, however long that takes here.
    for (let tries = 0; tries < 100 && !said(root.querySelector('.ui-decision-card')).includes('Approved by you'); tries++) await new Promise((resolve) => setTimeout(resolve, 5))
    await router.push('/c/harbour-museum')
    await settle(20)
    expect(said(part('Where it stands'))).not.toContain('your answer by 10:00')
    expect(said(part('Where it stands')!.querySelector('li'))).toContain('Order the pane for showcase 7, express')
  })

  test('one searches in this channel alone, from its head and from the search over everything', async () => {
    const { root, router, pane } = await open()
    expect(pane().querySelector('header a[aria-label="Search in #harbour-museum"]')!.getAttribute('href')).toContain('/search?in=harbour-museum')
    key(document.body, 'k', { ctrlKey: true })
    await settle(8)
    const field = root.ownerDocument.querySelector<HTMLInputElement>('dialog[open] input')!
    field.value = 'crate'
    field.dispatchEvent(new Event('input', { bubbles: true }))
    const entry = () => [...root.ownerDocument.querySelectorAll('[role=option]')].find((option) => said(option).startsWith('Search #harbour-museum for'))
    for (let tries = 0; tries < 100 && !entry(); tries++) await new Promise((resolve) => setTimeout(resolve, 10))
    await press(entry())
    expect(router.currentRoute.value.query).toMatchObject({ q: 'crate', in: 'harbour-museum' })
  })

  test('the files are those that count now: none that a newer version took the place of', async () => {
    const { part } = await open('/c/drawings')
    expect(said(part('Files'))).toContain('HM-204_floor-plan_rev-D.pdf')
    expect(said(part('Files'))).not.toContain('rev-C')
  })

  test('a pin is taken off where it stands and comes back with Undo', async () => {
    const { part } = await open()
    const pins = () => part('Pinned')!.querySelectorAll('li').length
    const before = pins()
    await press(part('Pinned')!.querySelector<HTMLElement>('[data-action="pinMessage"]'))
    expect(pins()).toBe(before - 1)
    key(document.body, 'z', { ctrlKey: true })
    await settle(8)
    expect(pins()).toBe(before)
  })

  test('a new purpose stands in the head of the channel at once', async () => {
    const { root, part } = await open()
    await press(part('Settings')!.querySelector<HTMLElement>('[data-key="purpose"] button, button'))
    const field = part('Settings')!.querySelector<HTMLTextAreaElement>('textarea')!
    field.value = 'Opening on Friday at six'
    field.dispatchEvent(new Event('input', { bubbles: true }))
    await settle()
    key(field, 'Enter', { ctrlKey: true })
    await settle(12)
    expect(state.conversations['harbour-museum']).toMatchObject({ purpose: 'Opening on Friday at six' })
    expect(said(root.querySelector('[data-pane="main"] .ui-pane-head'))).toContain('Opening on Friday at six')
  })
})
