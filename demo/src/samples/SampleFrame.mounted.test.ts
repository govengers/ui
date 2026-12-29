// The bar over a sample: it and the application are two documents, and the keys go to the one that has the focus.
import { afterEach, expect, test } from 'bun:test'
import { mount, settle, type Mounted } from '../../../scripts/test/mount'
import { mockAppearance } from '../site/appearance.mock'
import { sampleOf } from '.'
import type { Told } from './bridge'

mockAppearance()
const { default: SampleFrame } = await import('./SampleFrame.vue')

let view: Mounted | undefined
afterEach(() => { view?.unmount(); view = undefined })

test('whoever starts the tour in the bar is in the application when it begins; whoever chooses there stays', async () => {
  const entry = sampleOf('projects')!
  view = mount(SampleFrame, () => ({ entry, place: { path: '/', settings: {} } }))
  const inside = view.root.querySelector('iframe')!.contentWindow!
  let came = 0
  inside.focus = () => { came++ }
  const tell = async (story: Told['story']): Promise<number> => {
    const data: Told = { kind: 'told', path: '/', title: 'Today', look: entry.look, theme: 'light', density: 'comfortable', show: 'normal', story }
    window.dispatchEvent(Object.assign(new Event('message'), { data, origin: location.origin, source: inside }))
    await settle(4)
    return came
  }
  expect(await tell('ready')).toBe(1)
  const tour = [...view.root.querySelectorAll<HTMLButtonElement>('button')].find((button) => /tour/i.test(button.textContent!))!
  tour.focus()
  tour.click()
  await settle(4)
  expect([document.activeElement === tour, await tell('running')]).toEqual([true, 2])
  // What it says later takes nobody out of the bar.
  tour.focus()
  expect(await tell('running')).toBe(2)
})
