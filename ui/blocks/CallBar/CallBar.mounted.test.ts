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
  expect(view.root.querySelector('[role="timer"]')!.getAttribute('aria-label')).toBeTruthy()
})
