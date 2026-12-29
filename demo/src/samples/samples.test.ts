// What holds for every sample application in the list: a new one is checked the day it is added.
import { describe, expect, test } from 'bun:test'
import { until } from '../../../scripts/test/mount'
import type { Ref } from 'vue'
import type { RouteRecordRaw } from 'vue-router'
import { looks } from '../looks'
import { calls, live } from '../fake/api'
import { samples } from '.'
import { reserved } from './address'
import { momentOf, type Sample, type Showing } from './sample'
import { havingRead, openSample } from './testing'

const keysOf = (value: unknown, path = ''): string[] => (typeof value === 'object' && value !== null ? Object.entries(value).flatMap(([key, inner]) => keysOf(inner, `${path}.${key}`)) : [path])
const flat = (routes: readonly RouteRecordRaw[]): RouteRecordRaw[] => routes.flatMap((route) => [route, ...flat(route.children ?? [])])
const at = (messages: unknown, key: string): unknown => key.split('.').reduce((inner, part) => (inner as Record<string, unknown> | undefined)?.[part], messages)

test('each has its own address, name and look', () => {
  for (const key of ['id', 'name', 'look'] as const) expect(new Set(samples.map((sample) => sample[key])).size).toBe(samples.length)
  for (const { id, look, job, now } of samples) {
    expect(id).toMatch(/^[a-z][a-z0-9-]*$/)
    expect(looks.map(({ preset }) => preset)).toContain(look)
    // The old addresses of the looks lead to the starter application.
    expect(looks.map(({ preset }) => preset)).not.toContain(id)
    expect(job).toMatch(/^[A-Z].*\.$/)
    expect([1, 2, 3, 4, 5]).toContain(new Date(momentOf(now)).getDay())
  }
})

test('a state that is shown later changes the answers and keeps the connection', async () => {
  const { context, engine } = await openSample('starter')
  const { client, connection } = context.pair.value
  const show = context.show as Ref<Showing>
  /** What comes of a read and of a change. */
  const answers = async (): Promise<unknown[]> => (await Promise.allSettled([client.read(live.customers, {}), client.call(calls.markAllNotificationsRead, {}, undefined)])).map((answer) => (answer.status === 'fulfilled' ? 'done' : (answer.reason as { code?: string; name: string }).code ?? (answer.reason as Error).name))
  expect(await answers()).toEqual(['done', 'done'])
  show.value = 'refuse'
  expect(await answers()).toEqual(['done', 'internal'])
  show.value = 'offline'
  expect((await answers()).every((answer) => answer !== 'done')).toBe(true)
  show.value = 'slow'
  expect(engine.context.latency).toBeGreaterThan(1000)
  show.value = 'normal'
  expect([await answers(), connection.ended, client.ended]).toEqual([['done', 'done'], false, false])
})

test('one that began empty shows nothing, and keeps nothing for the full one', async () => {
  const { context } = await openSample('starter', '/', { show: 'empty' })
  expect((await context.pair.value.client.read(live.customers, {})).items).toEqual([])
  expect(context.pair.value.identity).toEndWith(':empty')
  const full = await openSample('starter')
  expect((await full.context.pair.value.client.read(live.customers, {})).items.length).toBeGreaterThan(5)
  expect(full.context.pair.value.identity).not.toContain('empty')
})

describe.each(samples.map(({ id }) => id))('%s', (id) => {
  // A module of a sample may ask for the clock as it is read, so it is loaded like on the page.
  const load = async (): Promise<Sample> => (await openSample(id)).sample

  test('its routes, areas and titles fit together', async () => {
    const { routes, navigation, messages } = await load()
    const names = flat(routes).flatMap(({ name }) => (typeof name === 'string' ? [name] : []))
    expect(new Set(names).size).toBe(names.length)
    for (const area of navigation((key) => key)) {
      if (area.to === undefined) expect(names).toContain(area.name)
      expect(at(messages.en, area.label)).toBeString()
    }
    for (const { meta } of flat(routes)) if (typeof meta?.['title'] === 'string') expect(at(messages.en, meta['title'])).toBeString()
  })

  test('says everything in both languages', async () => {
    const { messages } = await load()
    expect(keysOf(messages.de).sort()).toEqual(keysOf(messages.en).sort())
    expect(JSON.stringify(messages)).not.toContain('\u2014')
  })

  test('opens, shows every area, and answers an address it does not know', async () => {
    const { root, sample, router, go } = await openSample(id)
    for (const area of sample.navigation((key) => key)) {
      await go(router.resolve(area.to ?? { name: area.name }).fullPath)
      expect(root.querySelector('main h1')?.textContent?.trim()).toBeTruthy()
      expect(root.querySelector('[data-page]:not([data-page="missing"])')).not.toBeNull()
    }
    await go('/no/such/page')
    expect(root.querySelector('[data-page="missing"]')).not.toBeNull()
  })

  test('leaves the keys of the bar alone', async () => {
    const { root, sample, router, go } = await openSample(id)
    for (const area of sample.navigation((key) => key)) {
      await go(router.resolve(area.to ?? { name: area.name }).fullPath)
      for (const link of root.querySelectorAll<HTMLAnchorElement>('a[href*="?"]')) for (const key of new URL(link.href).searchParams.keys()) expect(reserved as readonly string[]).not.toContain(key)
    }
  })

  test('its story finds what it points at, to the end', async () => {
    const { story, context } = await openSample(id)
    if (story === undefined) return
    await story.start()
    // A wait for what is there already is passed at once, so a number may be missing; none comes twice.
    for (let step = story.current.value?.number; step !== undefined; step = story.current.value?.number) {
      await until(() => !story.lost.value)
      expect([step, story.lost.value]).toEqual([step, false])
      havingRead()
      await story.go()
      // The runner hears what Go pressed and goes on by itself, as soon as what comes of it is there: up to its patience.
      // What somebody else does comes with the time.
      for (let turn = 0; turn < 600 && story.current.value?.number === step; turn++) {
        if (story.current.value.wait) context.clock.set(context.clock.now() + 1000)
        await new Promise((resolve) => setTimeout(resolve, 10))
      }
      expect(story.current.value?.number ?? Infinity).toBeGreaterThan(step)
    }
    expect(story.done.value).toBe(true)
  }, 30_000)
})
