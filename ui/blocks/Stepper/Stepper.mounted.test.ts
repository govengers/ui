// Stepper mounted (D69): a step is left only when it is right, what is wrong is said in the step it
// stands in, and going back loses nothing. The fields here are native and bound to nothing, so what
// they hold is what the frame kept.
import { expect, test } from 'bun:test'
import { defineComponent, h, ref, type Component } from 'vue'
import { useRouter, type Router } from 'vue-router'
import { ApiError } from '../../../demo/src/api/runtime'
import { mount, settle } from '../../../scripts/test/mount'
import Field from '../../Field/Field.vue'
import { unread } from '../../steady'
import Stepper from './Stepper.vue'
import type { StepItem } from './stepper'

const read = () => new Promise((resolve) => setTimeout(resolve, unread + 100))
const text = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const three: StepItem[] = [
  { key: 'name', title: 'Name', summary: [{ label: 'Name', value: 'Nordhavn Rope' }] },
  { key: 'bank', title: 'Bank account', text: 'Nothing can be paid without it.', optional: true, summary: [{ label: 'IBAN' }] },
  { key: 'review', title: 'Review', review: true, continueLabel: 'Create supplier', action: 'createSupplier' },
]

async function setup(steps: StepItem[] = three, from = steps[0]!.key) {
  const at = ref(from)
  const items = ref(steps)
  const events: string[] = []
  const { root } = mount(Stepper as Component, () => ({
    'steps': items.value, 'modelValue': at.value, 'onUpdate:modelValue': (key: string) => { at.value = key }, 'onFinish': () => events.push('finish'), 'onSkip': (key: string) => events.push(`skip ${key}`),
  }), {
    default: ({ step, errors }: { step: StepItem; errors: Record<string, string> }) => (step.review ? [] : h(Field, { label: step.title, error: errors[step.key] }, () => h('input', { name: step.key, required: true }))),
  } as never)
  await settle()
  const field = (name: string): HTMLInputElement => root.querySelector<HTMLInputElement>(`input[name="${name}"]`)!
  const type = async (name: string, value: string): Promise<void> => {
    field(name).value = value
    field(name).dispatchEvent(new Event('input', { bubbles: true }))
    await settle()
  }
  const button = (name: string): HTMLButtonElement | undefined => [...root.querySelectorAll('button')].find((each) => text(each) === name)
  const press = async (name: string): Promise<void> => {
    button(name)!.click()
    await settle()
  }
  const states = (): string[] => [...root.querySelectorAll<HTMLElement>('.ui-steps__step')].map((step) => step.dataset['state']!)
  const alert = (): string => text(root.querySelector('fieldset:not([hidden]) [role="alert"], .ui-stepper__error'))
  return { root, at, items, events, field, type, button, press, states, alert }
}

test('Continue: an empty field is refused at the field, a second press does not pass the next step', async () => {
  const { at, root, field, type, button, press, alert } = await setup()
  await press('Continue')
  expect(at.value).toBe('name')
  expect(alert()).not.toBe('')
  expect(document.activeElement).toBe(field('name'))
  await type('name', 'Nordhavn Rope')
  button('Continue')!.click()
  await settle()
  button('Continue')!.click()
  await settle()
  expect(at.value).toBe('bank')
  expect((document.activeElement as HTMLElement).dataset['step']).toBe('bank')
  expect(root.querySelector('[aria-current="step"]')?.textContent).toContain('Bank account')
})

test('what only the page knows is said at the field, too; a run that fails keeps the step', async () => {
  let refused = true
  const { at, type, press, alert } = await setup([
    { key: 'name', title: 'Name', check: () => (refused ? { name: 'This one exists already.' } : undefined), run: async () => { throw new ApiError(409, { code: 'conflict', message: 'The list is closed for today.' }) } },
    { key: 'review', title: 'Review' },
  ])
  await type('name', 'Halvorsen Energy')
  await press('Continue')
  expect(alert()).toContain('This one exists already.')
  refused = false
  await press('Continue')
  expect([at.value, alert()]).toEqual(['name', 'The list is closed for today.'])
})

test('back and forth: the text stays, and only the step in sight is checked', async () => {
  const { at, field, type, press, root } = await setup()
  await type('name', 'Nordhavn Rope')
  await press('Continue')
  await read()
  await type('bank', 'DK50')
  await press('Back')
  expect(at.value).toBe('name')
  expect(root.querySelector<HTMLElement>('[data-step="name"]')?.dataset['turn']).toBe('back')
  expect(field('name').value).toBe('Nordhavn Rope')
  expect(field('bank').value).toBe('DK50')
  await type('bank', '') // out of sight, wrong, and none of the step's business
  await read()
  await press('Continue')
  expect(at.value).toBe('bank')
  expect(root.querySelector<HTMLElement>('[data-step="bank"]')?.dataset['turn']).toBe('next')
})

test('a field that is refused at the end opens the step it stands in, and from there one comes back', async () => {
  let taken = true
  const { at, events, field, type, press, states, alert } = await setup(three.map((step) => (step.review
    ? { ...step, run: async () => { if (taken) throw new ApiError(422, { code: 'invalid', message: 'invalid', fields: { name: 'This name is taken.', bank: 'Not a bank account.' } }) } }
    : step)))
  await type('name', 'Nordhavn Rope')
  await press('Continue')
  await read()
  await type('bank', 'DK50')
  await press('Continue')
  await read()
  await press('Create supplier')
  expect(at.value).toBe('name')
  expect(alert()).toContain('This name is taken.')
  expect(document.activeElement).toBe(field('name'))
  expect(states()).toEqual(['current', 'failed', 'upcoming'])
  await type('name', 'Nordhavn Ropes')
  expect(alert()).toBe('')
  await read()
  await press('Continue') // the next one that is wrong comes first
  expect(at.value).toBe('bank')
  expect(alert()).toContain('Not a bank account.')
  await type('bank', 'DK51')
  await read()
  await press('Back to Review')
  expect(at.value).toBe('review')
  taken = false
  await read()
  await press('Create supplier')
  expect(events).toEqual(['finish'])
})

test('a step that was emptied on the way back is asked for before anything is sent, wherever one goes from there', async () => {
  const { at, events, field, type, press, root, alert } = await setup(three.map((step) => (step.review ? { ...step, run: async () => { events.push('sent') } } : step)))
  await type('name', 'Nordhavn Rope')
  await press('Continue')
  await read()
  await type('bank', 'DK50')
  await press('Continue')
  await read()
  await press('Change Bank account')
  await type('bank', '')
  await read()
  // Not by the Button of this step but over the list, to a step before it.
  root.querySelector<HTMLElement>('.ui-steps__step button')!.click()
  await settle()
  expect(at.value).toBe('name')
  await read()
  await press('Back to Review')
  expect(at.value).toBe('bank')
  expect(alert()).toContain('Fill this in.')
  expect(document.activeElement).toBe(field('bank'))
  await type('bank', 'DK51')
  await read()
  await press('Back to Review')
  expect([at.value, events]).toEqual(['review', []])
  await read()
  await press('Create supplier')
  expect(events).toEqual(['sent', 'finish'])
})

test('a draft that is opened at its end is checked before it is sent, and knows what was skipped', async () => {
  const sent: string[] = []
  const { at, press, states, type } = await setup(three.map((step) => (step.review ? { ...step, run: async () => { sent.push('sent') } } : { ...step, skipped: step.key === 'bank' })), 'review')
  expect(states()).toEqual(['done', 'skipped', 'current'])
  await press('Create supplier')
  expect([at.value, sent]).toEqual(['name', []])
  await type('name', 'Nordhavn Rope')
  await read()
  await press('Back to Review')
  await read()
  await press('Create supplier')
  expect(sent).toEqual(['sent'])
})

test('what is filled in after all is no longer skipped; what was refused can still be skipped', async () => {
  let refused = true
  const { at, root, type, press, states } = await setup(three.map((step) => (step.review ? { ...step, run: async () => { if (refused) throw new ApiError(422, { code: 'invalid', message: 'invalid', fields: { bank: 'Not a bank account.' } }) } } : step)))
  await type('name', 'Nordhavn Rope')
  await press('Continue')
  await read()
  await press('Skip')
  await read()
  await press('Fill in Bank account')
  await type('bank', 'DK50')
  await read()
  await press('Back to Review')
  expect(states()[1]).toBe('done')
  expect(text(root.querySelector('.ui-step-review'))).not.toContain('Skipped')
  await read()
  await press('Create supplier')
  expect(at.value).toBe('bank')
  await read()
  await press('Skip')
  expect([at.value, states()[1]]).toEqual(['review', 'skipped'])
  refused = false
})

test('Skip passes over what is empty; the review says so and what that means, and leads back to each part', async () => {
  const { at, root, events, type, press, states, button } = await setup()
  await type('name', 'Nordhavn Rope')
  await press('Continue')
  await read()
  await press('Skip')
  expect(events).toEqual(['skip bank'])
  expect(states()).toEqual(['done', 'skipped', 'current'])
  expect([...root.querySelectorAll('.ui-step-review section')].map(text)).toEqual(['NameChange NameNameNordhavn Rope', 'Bank accountFill in Bank accountSkipped. Nothing can be paid without it.'])
  expect(button('Create supplier')?.dataset['action']).toBe('createSupplier')
  await press('Change Name')
  expect(at.value).toBe('name')
  await read()
  await press('Back to Review')
  expect(at.value).toBe('review')
  // Opened once more and still not wanted: it is no dead end.
  await read()
  await press('Fill in Bank account')
  expect(at.value).toBe('bank')
  await read()
  await press('Skip')
  expect([at.value, states()[1]]).toEqual(['review', 'skipped'])
})

test('past the step one came from nothing leads back, and a Button that sends says so', async () => {
  const sent: string[] = []
  const { at, press, root, type, button } = await setup(three.map((step) => (step.review ? { ...step, run: async () => { sent.push('sent') } } : step)))
  const list = async (nth: number): Promise<void> => {
    root.querySelectorAll<HTMLElement>('.ui-steps__step button')[nth]!.click()
    await settle()
    await read()
  }
  await type('name', 'Nordhavn Rope')
  await press('Continue')
  await read()
  await press('Skip')
  await read()
  await press('Back')
  expect(at.value).toBe('bank')
  await read()
  await list(0)
  expect(button('Back to Bank account')).toBeDefined()
  await list(1) // over the list, past the bank account
  expect(at.value).toBe('review')
  expect(button('Create supplier')).toBeDefined()
  expect(button('Back')).toBeDefined()
  expect(sent).toEqual([])
})

test('what the server refused and nobody changed keeps its mark, and does not stand in the way', async () => {
  let taken = true
  const { at, events, press, states, type } = await setup(three.map((step) => (step.review
    ? { ...step, run: async () => { if (taken) throw new ApiError(422, { code: 'invalid', message: 'invalid', fields: { name: 'This name is taken.' } }) } }
    : step)))
  await type('name', 'Nordhavn Rope')
  await press('Continue')
  await read()
  await press('Skip')
  await read()
  await press('Create supplier')
  expect(at.value).toBe('name')
  await read()
  await press('Back to Review')
  expect([at.value, states()[0]]).toEqual(['review', 'failed'])
  taken = false
  await read()
  await press('Create supplier')
  expect(events).toEqual(['skip bank', 'finish'])
})

test('leaving the page asks once something was typed, and no longer when it is finished or kept as a draft', async () => {
  const asked = async (drafts: boolean | 'steps', steps: StepItem[] = [{ key: 'name', title: 'Name' }]) => {
    let router: Router | undefined
    const at = ref('name')
    const Page = defineComponent({ setup: () => { router = useRouter(); return () => h(Stepper as Component, { steps, 'modelValue': at.value, drafts, 'onUpdate:modelValue': (key: string) => { at.value = key } }, { default: () => h('input', { name: 'name' }) }) } })
    const { root } = mount(Page)
    await router!.isReady()
    await settle()
    const type = async (): Promise<void> => {
      root.querySelector('input')!.dispatchEvent(new Event('input', { bubbles: true }))
      await settle()
    }
    const go = async (path: string): Promise<string> => {
      void router!.push(path)
      await settle()
      return root.querySelector('dialog[open]') ? 'asks' : router!.currentRoute.value.path
    }
    return { root, router: router!, type, go }
  }
  const { root, router, type, go } = await asked(false)
  expect(await go('/a')).toBe('/a')
  await type()
  expect(await go('/b')).toBe('asks')
  ;[...root.querySelectorAll('dialog button')].find((each) => text(each) === 'Keep editing')!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  await settle()
  expect(router.currentRoute.value.path).toBe('/a')
  root.querySelector<HTMLElement>('button[type="submit"]')!.click()
  await settle()
  expect(await go('/c')).toBe('/c')

  const kept = await asked(true)
  await kept.type()
  expect(await kept.go('/d')).toBe('/d')

  // Saved when a step is left: only what was typed since is asked for.
  const saved = await asked('steps', [{ key: 'name', title: 'Name' }, { key: 'more', title: 'More' }])
  await saved.type()
  saved.root.querySelector<HTMLElement>('button[type="submit"]')!.click()
  await settle()
  expect(await saved.go('/e')).toBe('/e')
  await saved.type()
  expect(await saved.go('/f')).toBe('asks')

  // Two steps with something new in them: saving one does not save the other, nor what is typed meanwhile.
  let through!: () => void
  const two = await asked('steps', [{ key: 'name', title: 'Name', run: () => new Promise<void>((resolve) => { through = resolve }) }, { key: 'more', title: 'More' }])
  const press = async (label: string): Promise<void> => {
    await read()
    ;[...two.root.querySelectorAll<HTMLElement>('button')].find((each) => text(each) === label)!.click()
    await settle()
  }
  await press('Continue')
  through()
  await settle()
  await two.type()
  await press('Back')
  await press('Continue')
  through()
  await settle()
  expect(await two.go('/g')).toBe('asks')

  const slow = await asked('steps', [{ key: 'name', title: 'Name', run: () => new Promise<void>((resolve) => { through = resolve }) }, { key: 'more', title: 'More' }])
  await slow.type()
  slow.root.querySelector<HTMLElement>('button[type="submit"]')!.click()
  await settle()
  await slow.type()
  through()
  await settle()
  expect(await slow.go('/h')).toBe('asks')
})

test('behind a locked step there is no way back', async () => {
  const { root, button, items } = await setup(three, 'review')
  expect(button('Back')).toBeDefined()
  expect(root.querySelectorAll('.ui-steps__step button')).toHaveLength(2) // a draft that is opened again
  items.value = three.map((step) => ({ ...step, locked: !step.review }))
  await settle()
  expect(button('Back')).toBeUndefined()
  expect(root.querySelectorAll('.ui-steps__step button')).toHaveLength(0)
  expect(root.querySelector('.ui-step-review button')).toBeNull()
})

test('in a dialog that was closed, what was typed is given up, and leaving the page asks nothing', async () => {
  let router: Router | undefined
  const at = ref('name')
  const steps: StepItem[] = [{ key: 'name', title: 'Name' }]
  const Page = defineComponent({ setup: () => { router = useRouter(); return () => h('dialog', { class: 'around' }, h(Stepper as Component, { steps, modelValue: at.value }, { default: () => h('input', { name: 'name' }) })) } })
  const { root } = mount(Page)
  await router!.isReady()
  await settle()
  const around = root.querySelector<HTMLDialogElement>('dialog.around')!
  around.showModal()
  root.querySelector('input')!.dispatchEvent(new Event('input', { bubbles: true }))
  await settle()
  around.close()
  await settle()
  void router!.push('/elsewhere')
  await settle()
  expect(router!.currentRoute.value.path).toBe('/elsewhere')
})
