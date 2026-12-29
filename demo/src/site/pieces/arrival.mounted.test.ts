// The address of something in an example, copied there: whoever opens it stands before that thing.
import { expect, spyOn, test } from 'bun:test'
import { defineComponent, h, ref } from 'vue'
import { mount } from '../../../../scripts/test/mount'
import { mockAppearance } from '../appearance.mock'

test('an example far down the page comes at once for an address that names nothing of the page, and the page goes to what it names', async () => {
  // Nothing comes near a screen that is not there.
  const { IntersectionObserver } = globalThis
  Object.assign(globalThis, { IntersectionObserver: class { observe(): void {} unobserve(): void {} disconnect(): void {} } })
  mockAppearance()
  const { useArrival } = await import('./arrival')
  const ExampleBlock = (await import('./ExampleBlock.vue')).default
  const brought: string[] = []
  const scroll = spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(function (this: HTMLElement) { brought.push(this.id) })
  const page = ref(false)
  const file = { render: () => h('p', { id: 'file-2' }, 'Soil report') }
  const example = { title: 'Files', template: '', script: '', style: '', lines: 1, demoOnly: false, plays: false, alone: false, also: [], load: async () => ({ __esModule: true, default: file }) }
  const view = mount(defineComponent(() => {
    useArrival(page)
    return () => page.value ? h(ExampleBlock, { entry: { name: 'Menu', path: 'ui/Menu', tier: 'primitive' } as never, example, index: 2, anchor: 'example-files' }) : undefined
  }))
  await view.router.push('/ui/Menu#file-2')
  page.value = true
  for (let tries = 0; brought.length === 0 && tries < 100; tries += 1) await new Promise(done => setTimeout(done, 10))
  expect(brought).toEqual(['file-2'])
  // It may take the focus and move the page from now on.
  expect(view.root.querySelector('[data-untouched]')).toBeNull()
  scroll.mockRestore()
  Object.assign(globalThis, { IntersectionObserver })
})
