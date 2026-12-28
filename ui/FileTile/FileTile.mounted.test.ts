// FileTile mounted: what somebody hears who does not see it: which one is shown, and what a press does.
import { afterEach, expect, test } from 'bun:test'
import { type Component } from 'vue'
import { mount, settle, type Mounted } from '../../scripts/test/mount'
import FileTile from './FileTile.vue'

let view: Mounted | undefined
afterEach(() => { view?.unmount(); view = undefined })

test('the one that is shown says so on its control, where the focus is', async () => {
  view = mount(FileTile as Component, () => ({ name: 'plan.pdf', shape: 'tile', current: true, onOpen: () => undefined }))
  await settle()
  expect(view.root.querySelector('button')?.getAttribute('aria-current')).toBe('true')
  expect(view.root.querySelectorAll('[aria-current]')).toHaveLength(1)
})

test('one that goes into the downloads says it, one that opens does not', async () => {
  view = mount(FileTile as Component, () => ({ name: 'plan.dxf', href: '/plan.dxf', download: true }))
  await settle()
  expect(view.root.querySelector('a')?.getAttribute('aria-label')).toBe('Download plan.dxf')
  expect(view.root.querySelector('.ui-file__saves')).not.toBeNull()
  view.unmount()
  view = mount(FileTile as Component, () => ({ name: 'plan.dxf', href: '/plan.dxf' }))
  await settle()
  expect(view.root.querySelector('a')?.getAttribute('aria-label')).toBeNull()
  expect(view.root.querySelector('.ui-file__saves')).toBeNull()
})
