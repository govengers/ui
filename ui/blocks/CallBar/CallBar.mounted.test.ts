// CallBar mounted (D69): the clock counts from when it began, stands still when it is held, and what changes is said once.
import { expect, test } from 'bun:test'
import { shallowRef, type Component } from 'vue'
import { mount, settle } from '../../../scripts/test/mount'
import CallBar from './CallBar.vue'

const ago = (seconds: number) => new Date(Date.now() - seconds * 1000).toISOString()

async function mountBar(first: Record<string, unknown>) {
  const props = shallowRef<Record<string, unknown>>({ title: 'Morning round', label: 'Talk in Morning round', ...first })
  const heard: string[] = []
  const view = mount(CallBar as Component, () => ({ ...props.value, onOpen: () => heard.push('open'), onEnd: () => heard.push('end'), 'onUpdate:muted': (on: boolean) => heard.push(`muted ${on}`) }))
  await settle()
  const text = (selector: string) => view.root.querySelector(selector)?.textContent?.trim()
  const button = (name: string) => [...view.root.querySelectorAll<HTMLButtonElement>('button')].find((one) => one.getAttribute('aria-label') === name)
  return { view, heard, text, button, change: async (more: Record<string, unknown>) => { props.value = { ...props.value, ...more }; await settle() } }
}

test('the clock counts from the start and has hours only when there are some', async () => {
  const from = { state: 'held', startedAt: '2027-01-11T08:00:00Z' }
  expect((await mountBar({ ...from, until: '2027-01-11T08:02:14Z' })).text('time')).toBe('2:14')
  expect((await mountBar({ ...from, until: '2027-01-11T09:02:14Z' })).text('time')).toBe('1:02:14')
  expect((await mountBar({ startedAt: ago(100) })).text('time')).toMatch(/^1:(39|40)$/)
  expect((await mountBar({ state: 'starting', startedAt: ago(5) })).text('time')).toBeUndefined()
})

test('held and ended stand at the time they had', async () => {
  const { text, change, button } = await mountBar({ startedAt: '2027-01-11T08:00:00Z' })
  await change({ state: 'held', until: '2027-01-11T08:01:00Z' })
  expect(text('time')).toBe('1:00')
  expect(text('[role="status"]')).toBe('On hold')
  await change({ state: 'ended', until: '2027-01-11T08:05:00Z' })
  expect(text('time')).toBe('5:00')
  expect(button('Leave')).toBeUndefined()
})

test('no value for muted, no such button; with one it says what a press does', async () => {
  const { heard, button, change } = await mountBar({ startedAt: ago(3), actions: { mute: 'muteMe', end: 'leaveTalk' } })
  expect(button('Mute')).toBeUndefined()
  await change({ muted: false })
  button('Mute')!.click()
  await change({ muted: true })
  expect(button('Mute')).toBeUndefined()
  expect(button('Unmute')!.dataset['action']).toBe('muteMe')
  button('Leave')!.click()
  expect(heard).toEqual(['muted true', 'end'])
})

test('nothing is said while it runs: the clock and who speaks change all the time', async () => {
  const { text, view } = await mountBar({ startedAt: ago(3), note: 'Leyla is speaking', speaking: true })
  expect(text('[role="status"]')).toBe('')
  const name = view.root.querySelector('.ui-call-bar__open')!
  expect(name.getAttribute('aria-label')).toBe('Morning round') // the name of the Button stays
  expect(view.root.querySelector(`#${CSS.escape(name.getAttribute('aria-describedby')!)}`)?.textContent).toContain('Leyla is speaking')
})

test('ended it has nothing left to press but its name, which takes the focus from the Button that ended it', async () => {
  const { view, button, change } = await mountBar({ startedAt: ago(3), muted: false })
  button('Leave')!.focus()
  await change({ state: 'ended', until: new Date().toISOString() })
  expect([...view.root.querySelectorAll('button')]).toEqual([document.activeElement as HTMLButtonElement])
})

test('held has its own word, never the note of what ran, and that it goes on is said', async () => {
  const { text, change } = await mountBar({ startedAt: '2027-01-11T08:00:00Z', note: 'Leyla is speaking' })
  await change({ state: 'held', until: '2027-01-11T08:01:00Z' })
  expect([text('.ui-call-bar__note'), text('[role="status"]')]).toEqual(['On hold', 'On hold'])
  await change({ heldLabel: 'Paused' })
  expect(text('.ui-call-bar__note')).toBe('Paused')
  await change({ state: 'running' })
  expect([text('.ui-call-bar__note'), text('[role="status"]')]).toEqual(['Leyla is speaking', 'Goes on'])
  await change({ state: 'lost' })
  await change({ state: 'running' })
  expect(text('[role="status"]')).toBe('Connected again')
})

test('while the call that ends it is on its way a second press does nothing', async () => {
  const { heard, button, change } = await mountBar({ startedAt: ago(3) })
  button('Leave')!.click()
  await change({ ending: true })
  button('Leave')!.click()
  expect([heard, button('Leave')!.getAttribute('aria-busy')]).toEqual([['end'], 'true'])
})

test('that somebody is there is said, and after a pause the clock does not go back', async () => {
  const beside = await mountBar({ startedAt: ago(3) }) // its clock ticks on the full second
  const { text, change } = await mountBar({ state: 'starting' })
  await change({ state: 'running', startedAt: ago(0) })
  expect(text('[role="status"]')).toBe('Connected')
  await new Promise((resolve) => setTimeout(resolve, 1050 - (Date.now() % 1000) + 600)) // well after a tick
  await change({ state: 'held', startedAt: ago(60), until: new Date().toISOString() })
  await change({ state: 'running', startedAt: ago(60), until: undefined })
  expect(text('time')).toBe('1:00')
  beside.view.unmount()
})

test('where nobody listens the name is no Button, and there is none to end it', async () => {
  const names = async (more: Record<string, unknown>) => {
    const view = mount(CallBar as Component, () => ({ title: 'Seun Adeyi', label: 'Call with Seun Adeyi', startedAt: ago(3), ...more }))
    await settle()
    return [...view.root.querySelectorAll('button')].map((one) => one.getAttribute('aria-label'))
  }
  expect(await names({ onEnd: () => undefined })).toEqual(['Leave'])
  expect(await names({})).toEqual([])
})
