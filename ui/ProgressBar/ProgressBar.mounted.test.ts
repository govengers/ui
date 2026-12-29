// ProgressBar mounted (D69): it never tells a share it was not told, not as a value and not to the eye.
import { afterEach, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { mount, settle, type Mounted } from '../../scripts/test/mount'
import ProgressBar from './ProgressBar.vue'

let view: Mounted | undefined
afterEach(() => { view?.unmount(); view = undefined })
const bar = (props: Record<string, unknown>): { native: HTMLProgressElement; state: string | undefined; fill: HTMLElement | null } => {
  view?.unmount()
  view = mount(ProgressBar, () => ({ label: 'Writing the index', ...props }))
  const box = view.root.querySelector<HTMLElement>('.ui-progress-bar')!
  return { native: box.querySelector('progress')!, state: box.dataset['state'], fill: box.querySelector('.ui-progress-bar__fill') }
}

test('a share is whole percent, never past its ends, and 100 only at the end', async () => {
  expect(['0.456', '0.999', '7', '-1'].map((value) => bar({ value: Number(value) }).native.value)).toEqual([45, 99, 100, 0])
  await settle()
})

test('without a share there is no value and the line says so; waiting it is empty and still', () => {
  expect([bar({}).native.hasAttribute('value'), bar({}).state, bar({ value: Number.NaN }).state]).toEqual([false, 'unknown', 'unknown'])
  expect([bar({ still: true }).state, bar({ still: true }).fill, bar({ still: true, value: 0.3 }).fill === null]).toEqual(['still', null, false])
})

test('with animations off the travelling part rests in the middle, pale: at the start it would be a quarter done', () => {
  const css = readFileSync(join(import.meta.dir, 'ProgressBar.vue'), 'utf8')
  const rest = css.slice(css.indexOf('[data-state="unknown"] >'), css.indexOf('@keyframes'))
  const [, start, end] = /\binset-inline: (\d+)(?:%)? (\d+)%;/.exec(rest)!.map(Number)
  const [, moved] = /\btranslate: calc\(var\(--_way\) \* (\d+)%\) 0;/.exec(rest)!.map(Number)
  const wide = 100 - start! - end!
  // A quarter of the track, and as much of it before as behind.
  expect([wide, start! + wide * moved! / 100, /\bopacity: ([\d.]+);/.exec(rest)![1]]).toEqual([25, 37.5, '0.35'])
  // And no other rule has a say in it.
  expect(css.match(/\[data-state="unknown"\]/g)).toHaveLength(1)
})
