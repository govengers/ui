// checklist: where a list stands, and what stands in the way of going on.
import { expect, test } from 'bun:test'
import { standing, type Check, type CheckState } from './checklist'

const list = (...states: CheckState[]): Check[] => states.map((state, index) => ({ key: `${index}`, label: state, state }))

test('skipped does not count, a warning does not block, what failed is looked at first', () => {
  const stand = standing(list('done', 'open', 'warning', 'skipped', 'running', 'failed'))
  expect([stand.done, stand.total]).toEqual([1, 5])
  expect(stand.blocking.map(({ label }) => label)).toEqual(['open', 'running', 'failed'])
  expect(stand.current?.label).toBe('failed')
  expect(standing(list('done', 'open', 'running')).current?.label).toBe('running')
  expect(standing(list('done', 'warning'))).toMatchObject({ blocking: [], warnings: 1, current: { label: 'warning' } })
  expect(standing(list('done', 'done')).current).toBeUndefined()
})
