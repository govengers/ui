// The search over everything: each kind of record under its heading, and a pick opens that record.
import { expect, test } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import { openSample } from '../testing'
import type { Shown, Tables } from './model'

const said = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const options = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('dialog [role="option"]')]
async function look(text: string): Promise<string[]> {
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true, cancelable: true }))
  await settle(6)
  const field = document.querySelector<HTMLInputElement>('dialog [role="combobox"]')!
  field.value = text
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await new Promise((resolve) => setTimeout(resolve, 200)) // it waits for the last letter
  await settle(10)
  return options().map(said)
}

test.each([
  ['test lab', 'Test lab', 'Radio certification', '/timeline?phase=ce-lab'],
  ['release for pilot', 'Release for pilot', 'Pilot build', '/timeline?gate=g-pilot'],
  ['cycle 30', 'Cycle 30', '26 Feb', '/cycles/30'],
  ['pilot build', 'Pilot build', 'Henrike Vossen', '/timeline?project=pilot'],
  ['tomasz wieczorek', 'Tomasz Wieczorek', 'Radio firmware', '/issues?tab=open&assignee=tomasz'],
  ['hw-88', 'HW-88 Rework the antenna match', 'In progress', '/issues/HW-88'],
])('finds "%s" and opens it', async (text, name, beside, address) => {
  const app = await openSample<Tables, Shown>('projects', '/')
  await look(text)
  const row = options().find((option) => said(option).startsWith(name) && said(option).includes(beside))
  expect(row).toBeTruthy()
  row!.click()
  await settle(12)
  expect(app.router.currentRoute.value.fullPath.replace(/^\/app\/projects/, '')).toBe(address)
})

test('who and what is called so stands before the issues that only have to do with it, each kind with its sign', async () => {
  await openSample<Tables, Shown>('projects', '/')
  const found = await look('tomasz')
  expect(found.slice(0, 2)).toEqual(['Tomasz WieczorekRadio firmware', 'FW-214 Radio drops off the mesh after a brown-outTomaszIn progress'])
  expect(options().every((option) => option.querySelector('svg'))).toBe(true)
  const radio = await look('radio')
  expect(radio.findIndex((row) => row.startsWith('Radio freeze'))).toBeLessThan(radio.findIndex((row) => /^[A-Z]+-\d+ /.test(row)))
  expect(radio[0]).toStartWith('Radio certification')
  // Nothing by words that are not on its row.
  expect((await look('test'))[0]).toStartWith('Test lab')
})
