// Choosing a look: another one, and the one an application brought along.
import { beforeAll, expect, test } from 'bun:test'
import { ref, type Component } from 'vue'
import { mount } from '../../../../scripts/test/mount'
import { looks } from '../../looks'
import { mockAppearance } from '../appearance.mock'

const chosen: string[] = []
let LookChoice: Component
beforeAll(async () => {
  mockAppearance({ looks, wanted: ref('ledger'), choose: ({ look }: { look: string }) => { chosen.push(look) } })
  LookChoice = (await import('./LookChoice.vue')).default
})

test('a press on the look that is worn already chooses it, once, and so does one on another', () => {
  const view = mount(LookChoice, () => ({ label: 'Look' }))
  const radio = (look: string): HTMLInputElement => view.root.querySelector<HTMLInputElement>(`input[value="${look}"]`)!
  expect([radio('neutral').checked, radio('ledger').checked]).toEqual([false, true])
  radio('ledger').click()
  radio('neutral').click()
  expect(chosen).toEqual(['ledger', 'neutral'])
})
