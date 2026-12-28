// A new version while somebody looks round: the bar says so, a reload brings it and changes nothing
// else, and the corner says once what it is good for and leads there.
import { expect, test } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import { isShown, usePopovers } from '../../../../scripts/test/popover'
import { parseChangelogs } from '../../../../ui/changelog'
import type { Shown, Tables } from '../../fake/data'
import { openSample } from '../testing'
import { files } from './release'

usePopovers()
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))
async function press(element: HTMLElement | null | undefined): Promise<void> {
  await wait(2)
  expect(element ?? null).not.toBeNull()
  element!.click()
  await settle(8)
}

test('from the hint in the bar to the place the news is about', async () => {
  const { root, engine, context, router } = await openSample<Tables, Shown>('starter', '/customers')
  const panel = (): HTMLElement | null => root.querySelector('.ui-whats-new')
  expect(root.querySelector('.ui-update-hint__button')).toBeNull()
  engine.store.update('customers', engine.store.tables.customers[0]!.id, { note: 'Stays.' })
  context.clock.set(context.clock.now() + 60_000)
  await settle(4)
  await press(root.querySelector<HTMLElement>('.ui-update-hint__button'))
  await press(root.querySelector<HTMLElement>('[data-action="reload"]'))
  expect(panel()).toBeNull()
  await wait(700 + 1200 + 150)
  await settle(4)
  expect(root.querySelector('.ui-update-hint__button')).toBeNull()
  expect(isShown(panel()!)).toBe(true)
  expect(panel()!.querySelector('h2')?.textContent).toBe('What is still to come in')
  expect(engine.store.tables.customers[0]!.note).toBe('Stays.')
  await press(panel()!.querySelector<HTMLElement>('a.ui-button'))
  expect(router.currentRoute.value.fullPath).toBe('/orders?tab=open')
  expect(root.querySelector('.ui-page-header')?.textContent).toContain('is still to come in from all orders')
  expect(isShown(panel()!)).toBe(false)
})

test('both languages say the same versions, and every way in them is a view', async () => {
  const { router } = await openSample<Tables, Shown>('starter', '/')
  const [en, de] = [parseChangelogs(files.en), parseChangelogs(files.de)]
  expect([en.errors, de.errors]).toEqual([[], []])
  const shape = ({ lines }: typeof en): unknown => lines.map(({ line, releases }) => [line, releases.map(({ version, date, groups }) => [version, date, groups.map(({ group, items, leads }) => [group, items.length, Object.values(leads ?? {}).map(({ to }) => to)])])])
  expect(shape(de)).toEqual(shape(en))
  for (const { releases } of en.lines) for (const { groups } of releases) for (const { leads } of groups) for (const { to } of Object.values(leads ?? {})) expect(router.resolve(to).name).toBeTruthy()
})
