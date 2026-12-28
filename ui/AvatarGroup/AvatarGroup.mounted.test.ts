// AvatarGroup mounted (D69): who gets a disc, that every name can be reached, by the name of the
// control and in its list, and what stands there for nobody. That the discs overlap without cutting a
// letter, on every ground, is a browser check.
import { afterEach, expect, test } from 'bun:test'
import { defineComponent, h, reactive, type Component } from 'vue'
import { mount, settle, type Mounted } from '../../scripts/test/mount'
import AvatarGroup, { type AvatarPerson } from './AvatarGroup.vue'

let view: Mounted | undefined
afterEach(() => {
  view?.unmount()
  view = undefined
})
const crew: AvatarPerson[] = [
  { name: 'Aylin Demir', detail: 'Site manager', status: 'online' }, { name: 'Jonas Kraus' }, { name: 'Nora Berg' },
  { name: 'Samuel Osei' }, { name: 'Tim Vogt' }, { name: 'Ingrid Solberg' },
]
const show = (props: Record<string, unknown>) => {
  view?.unmount()
  view = mount(AvatarGroup as Component, () => ({ label: 'Crew', ...props }))
  return view.root.querySelector<HTMLElement>('.ui-avatar-group')!
}
const discs = () => [...view!.root.querySelectorAll('.ui-avatar-stack > span')].map(each => each.textContent)

test('as many discs as fit, the last one with the number of the others, and never "+1"', () => {
  show({ people: crew })
  expect(discs()).toEqual(['AD', 'JK', 'NB', '+3'])
  show({ people: crew.slice(0, 4) })
  expect(discs()).toEqual(['AD', 'JK', 'NB', 'SO'])
  show({ people: crew.slice(0, 5) })
  expect(discs()).toEqual(['AD', 'JK', 'NB', '+2'])
  show({ people: crew, max: 2 })
  expect(discs()).toEqual(['AD', '+5'])
  show({ people: crew.slice(0, 2), max: 1 })
  expect(discs()).toEqual(['AD', 'JK'])
  show({ people: Array.from({ length: 1284 }, (_, n) => ({ name: `Person ${n}` })), max: 3 })
  expect(discs().at(-1)).toBe('+1,282')
})

test('the control says who is seen and how many more there are; its list has everybody, with role and status', async () => {
  const button = show({ people: crew })
  expect(button.tagName).toBe('BUTTON')
  expect(button.getAttribute('aria-label')).toBe('Crew: Aylin Demir, Jonas Kraus, Nora Berg and 3 more')
  expect(show({ people: crew.slice(0, 2) }).getAttribute('aria-label')).toBe('Crew: Aylin Demir and Jonas Kraus')
  const press = show({ people: crew })
  await new Promise(resolve => setTimeout(resolve, 2))
  press.click()
  await settle(1)
  expect(press.getAttribute('aria-expanded')).toBe('true')
  const panel = document.getElementById(press.getAttribute('aria-controls')!)!
  expect(panel.querySelector('h2')?.textContent).toBe('Crew')
  expect([...panel.querySelectorAll('.ui-avatar-group__name')].map(each => each.firstChild?.textContent)).toEqual(crew.map(({ name }) => name))
  expect(panel.querySelector('li')?.textContent).toBe('ADAylin DemirSite managerOnline')
})

test('static is one image with all names, and nothing to press', () => {
  const image = show({ people: crew, static: true })
  expect([image.tagName, image.getAttribute('role'), view!.root.querySelector('button')]).toEqual(['SPAN', 'img', null])
  expect(image.getAttribute('aria-label')).toBe('Crew: Aylin Demir, Jonas Kraus, Nora Berg, Samuel Osei, Tim Vogt, and Ingrid Solberg')
})

test('somebody whose name did not come is said and stands in the list', async () => {
  const press = show({ people: [crew[0], { name: ' ' }, { name: '', kind: 'company' }] })
  expect(press.getAttribute('aria-label')).toBe('Crew: Aylin Demir, Unknown person, and Unknown company')
  await new Promise(resolve => setTimeout(resolve, 2))
  press.click()
  await settle(2)
  expect([...view!.root.querySelectorAll('.ui-avatar-group__name')].map(each => each.firstChild?.textContent)).toEqual(['Aylin Demir', 'Unknown person', 'Unknown company'])
})

test('for nobody it says so', () => {
  show({ people: [] })
  expect(view!.root.textContent).toBe('Nobody')
})

test('when the last one goes while the focus is here, it goes on to the next control', async () => {
  for (const opened of [false, true]) {
    view?.unmount()
    const props = reactive({ people: crew.slice(0, 1) })
    view = mount(defineComponent(() => () => h('ul', [h('li', h(AvatarGroup, { label: 'Crew', ...props })), h('li', h('button', { type: 'button' }, 'Next'))])))
    await new Promise(resolve => setTimeout(resolve, 2))
    const [group, next] = view.root.querySelectorAll('button')
    group!.focus()
    if (opened) group!.click()
    await settle(2)
    props.people = []
    await settle(2)
    expect(view.root.textContent).toContain('Nobody')
    expect(document.activeElement === next).toBe(true)
  }
})
