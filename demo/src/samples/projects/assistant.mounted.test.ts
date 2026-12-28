// The assistant beside the page, and what can be done from a sentence: by the names of the calls, with toast and Undo.
import { expect, test } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import { findAction } from '../../../../ui/agent/registry'
import { openSample } from '../testing'
import type { Shown, Tables } from './model'

const said = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()

test('it opens from the bar, begins with its questions, and answers one that is pressed', async () => {
  const { root, context } = await openSample<Tables, Shown>('projects', '/')
  const opener = root.querySelector<HTMLElement>('[data-agent-open]')!
  opener.click()
  await settle(4)
  const dock = root.querySelector<HTMLElement>('.ui-agent-dock')!
  expect(opener.getAttribute('aria-expanded')).toBe('true')
  const question = [...dock.querySelectorAll<HTMLElement>('button')].find((button) => said(button) === 'What stands between us and the radio freeze?')!
  question.click()
  await settle(4)
  context.clock.set(context.clock.now() + 10_000)
  await settle(6)
  expect(said(dock)).toContain('That is 4 days of work for Tomasz')
  expect([...dock.querySelectorAll('a')].map((link) => link.getAttribute('href'))).toContain('/issues/HW-88')
  opener.click()
  await settle(2)
  expect(opener.getAttribute('aria-expanded')).toBe('false')
})

test('what a view can do has the name of the call, and goes the way of a press', async () => {
  const { engine, go } = await openSample<Tables, Shown>('projects', '/')
  await findAction('planIssue')!.run({ id: 'FW-219', person: 'jonas', week: '2027-02-08' })
  await settle(4)
  expect(engine.context.get('issues', 'FW-219').assignee).toBe('jonas')
  const toast = [...document.querySelectorAll('.ui-toast')].at(-1)!
  expect(said(toast)).toContain('Jonas')
  ;[...toast.querySelectorAll<HTMLElement>('button')].find((button) => said(button) === 'Undo')!.click()
  await settle(6)
  expect(engine.context.get('issues', 'FW-219').assignee).toBe('tomasz')
  expect(findAction('movePhase')).toBeUndefined()
  await go('/timeline')
  await findAction('movePhase')!.run({ id: 'ce-scan', start: '2027-03-01', end: '2027-03-05' })
  await settle(4)
  expect(engine.context.get('phases', 'ce-scan').end).toBe('2027-03-05')
})
