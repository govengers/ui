// An application in a frame: as wide as it is asked to be and drawn smaller, but never larger than it is.
import { join } from 'node:path'
import { afterAll, beforeAll, expect, mock, test } from 'bun:test'
import type { Component } from 'vue'
import { mount, settle } from '../../../../scripts/test/mount'
import { mockAppearance } from '../appearance.mock'

let room = 0
let LiveView: Component
const { ResizeObserver, IntersectionObserver } = globalThis
beforeAll(async () => {
  // Both say at once what there is to say.
  const saying = (entry: () => unknown) => function (tell: (entries: unknown[]) => void) { return { observe: () => tell([entry()]), disconnect: () => undefined } }
  Object.assign(globalThis, { ResizeObserver: saying(() => ({ contentRect: { width: room, height: 448 } })), IntersectionObserver: saying(() => ({ isIntersecting: true })) })
  LiveView = (await import('./LiveView.vue')).default
})
afterAll(() => { Object.assign(globalThis, { ResizeObserver, IntersectionObserver }) })

async function drawn(box: number, width: number): Promise<string[]> {
  room = box
  const view = mount(LiveView, () => ({ look: 'neutral', width }))
  await settle()
  const { style } = view.root.querySelector('iframe')!
  const says = [style.width, style.height, style.scale]
  view.unmount()
  return says
}

test('a phone on a phone, a desktop on a tablet, and a phone on a tablet is as wide as its box, not twice as large', async () => {
  expect(await drawn(351, 390)).toEqual(['390px', '498px', '0.9'])
  expect(await drawn(735, 980)).toEqual(['980px', '598px', '0.75'])
  expect(await drawn(718, 390)).toEqual(['718px', '448px', '1'])
})

test('another state of the list comes over the one before, which stays until that one stands', async () => {
  room = 1040
  mockAppearance()
  mock.module(join(import.meta.dir, 'presets.ts'), () => ({ groundOf: () => 'white' }))
  const States = (await import('./figures/States.vue')).default as Component
  const view = mount(States)
  await settle(8)
  const frames = () => [...view.root.querySelectorAll<HTMLElement>('.view')].map((box) => [new URL(box.querySelector('iframe')!.src).searchParams.get('show'), box.hasAttribute('inert'), box.style.background])
  const [[, , ground]] = frames() as [[string | null, boolean, string]]
  await view.router.replace('/?state=error')
  await settle(8)
  expect(frames()).toEqual([[null, true, ground], ['error', false, 'none']])
  view.root.querySelectorAll('iframe')[1]!.dispatchEvent(new Event('transitionend'))
  await settle()
  expect(frames()).toEqual([['error', false, ground]])
})
