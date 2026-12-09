// PageHeader mounted (D69, D107): `loading` puts a Skeleton bar where the title will be, named
// "Loading" for assistive technology, and one where the subtitle will be unless it is known.
// How tall the bars are against the text that replaces them is layout: a browser probe checks it.
import { afterEach, expect, test } from 'bun:test'
import { h, type Component } from 'vue'
import { mount, settle, type Mounted } from '../../scripts/test/mount'
import PageHeader from './PageHeader.vue'

let view: Mounted | undefined
afterEach(() => {
  view?.unmount()
  view = undefined
})

const parts = (root: HTMLElement) => {
  const header = root.querySelector('.ui-page-header')
  const title = root.querySelector('.ui-page-header__title')
  const subtitle = root.querySelector('.ui-page-header__subtitle')
  return {
    busy: header?.getAttribute('aria-busy') ?? null,
    title: title?.textContent?.replace(/ /g, ' ').trim(),
    titleBar: title?.querySelector('.ui-skeleton') !== null,
    subtitle: subtitle?.textContent?.replace(/ /g, ' ').trim() ?? null,
    subtitleBar: subtitle?.querySelector('.ui-skeleton') !== null && subtitle !== null,
  }
}

test('loaded: the title and subtitle, not busy', async () => {
  view = mount(PageHeader as Component, () => ({ title: 'Acme GmbH', subtitle: 'Customer since 2019' }))
  await settle(1)
  expect(parts(view.root)).toEqual({ busy: null, title: 'Acme GmbH', titleBar: false, subtitle: 'Customer since 2019', subtitleBar: false })
})

test('loading: bars for the title and the unknown subtitle, the heading named Loading, busy', async () => {
  view = mount(PageHeader as Component, () => ({ title: 'Customer', loading: true }))
  await settle(1)
  expect(parts(view.root)).toEqual({ busy: 'true', title: 'Loading', titleBar: true, subtitle: '', subtitleBar: true })
})

test('loading keeps a known subtitle and does not render the title slot', async () => {
  view = mount(PageHeader as Component, () => ({ title: 'Customer', subtitle: 'Customers', loading: true }), { title: () => h('span', 'Rich title') })
  await settle(1)
  expect(parts(view.root)).toEqual({ busy: 'true', title: 'Loading', titleBar: true, subtitle: 'Customers', subtitleBar: false })
})

test('no subtitle and not loading: no subtitle line', async () => {
  view = mount(PageHeader as Component, () => ({ title: 'Customers' }))
  await settle(1)
  expect(parts(view.root).subtitle).toBeNull()
})
