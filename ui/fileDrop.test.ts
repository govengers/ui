// fileDrop: who gets what is dropped or pasted. Folders and the overlay are in FileUpload's tests.
import { expect, test } from 'bun:test'
import { defineComponent, h, ref } from 'vue'
import { mount, settle } from '../scripts/test/mount'
import { useFileDrop } from './fileDrop'

const photo = new File(['x'], 'image.png', { type: 'image/png' })
/** A drag or a paste as the browser sends it; jsdom has neither. */
function send(type: string, target: Element, more: object): boolean {
  const event = Object.assign(new Event(type, { bubbles: true, cancelable: true }), more)
  target.dispatchEvent(event)
  return event.defaultPrevented
}
const held = (types: string[]) => ({ dataTransfer: { types, items: types.includes('Files') ? [{ kind: 'file', type: photo.type, getAsFile: () => photo }] : [], dropEffect: 'none' } })
const copied = (types: string[]) => ({ clipboardData: { types, files: [photo] } })

/** Two places beside each other on one page; the second takes what is pasted. */
async function page() {
  const got: string[] = []
  const place = (name: string, paste: boolean) => defineComponent(() => {
    const zone = ref<HTMLElement | null>(null)
    const { near, over } = useFileDrop({ take: (files) => got.push(...files.map((file) => `${name}: ${file.name.replace(/ .*(?=\.)/, '')}`)), zone, paste })
    return () => h('div', { ref: zone, id: name, 'data-near': near.value, 'data-over': over.value }, h('textarea'))
  })
  const [first, second] = [place('first', false), place('second', true)]
  const view = mount(defineComponent({ render: () => h('main', [h(first), h(second), h('p', 'beside')]) }))
  await settle(1)
  return { got, first: view.root.querySelector('#first')!, second: view.root.querySelector('#second')!, beside: view.root.querySelector('p')!, view }
}

test('files over the window show every place, and only the one under the pointer gets them', async () => {
  const { got, first, second, beside } = await page()
  send('dragenter', second, held(['Files']))
  await settle(1)
  const look = () => [first, second].map((one) => [one.getAttribute('data-near'), one.getAttribute('data-over')].join())
  expect(look()).toEqual(['true,false', 'true,true'])
  expect(send('drop', beside, held(['Files']))).toBe(true) // the browser would leave the page for it
  await settle(1)
  expect([got, look()]).toEqual([[], ['false,false', 'false,false']])
  send('drop', first, held(['Files']))
  await settle(1)
  expect(got).toEqual(['first: image.png'])
  expect(send('drop', first, held(['text/plain']))).toBe(false)
})

test('a pasted picture goes to the place that takes it, under a name of its own; copied cells stay text', async () => {
  const { got, second, view } = await page()
  const field = second.querySelector('textarea')!
  field.focus()
  expect(send('paste', field, copied(['text/plain', 'Files']))).toBe(false)
  expect(send('paste', field, copied(['Files']))).toBe(true)
  expect(got).toEqual(['second: Screenshot.png'])
  view.unmount()
  expect(send('paste', document.body, copied(['Files']))).toBe(false)
})
