import { expect, mock, test } from 'bun:test'
import { createMemoryHistory, createRouter, type RouteLocationNormalizedLoaded } from 'vue-router'

await mock.module('../live', () => ({ needLive: () => Promise.resolve() }))
const { pieces } = await import('./routes')

test('a link that names only a query or a part of the page keeps the path of a block', () => {
  const router = createRouter({ history: createMemoryHistory(), routes: pieces })
  for (const path of ['/ui/blocks/Composer', '/ui/Button', '/pages/ListPage']) {
    const here = router.resolve(path)
    expect(here.matched).toHaveLength(1)
    const there = router.resolve({ query: { stage: 'dark' }, hash: '#props' }, here as RouteLocationNormalizedLoaded)
    expect([there.fullPath, router.resolve(there.fullPath).matched.length]).toEqual([`${path}?stage=dark#props`, 1])
  }
  const [route] = router.resolve('/ui/blocks/Composer').matched
  expect((route!.props['default'] as (to: unknown) => unknown)(router.resolve('/ui/blocks/Composer'))).toEqual({ group: 'ui/blocks', name: 'Composer' })
})
