// settled: what stays on the page while another team or another cycle is asked for, and for how long.
import { expect, test } from 'bun:test'
import { effectScope, ref, shallowRef } from 'vue'
import { useSettled } from './settled'

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))
function ask() {
  const [data, error, team] = [shallowRef<{ of: string } | undefined>({ of: 'all' }), shallowRef<unknown>(), ref('all')]
  const scope = effectScope()
  const shown = scope.run(() => useSettled({ data, error }, () => team.value))!
  return { data, error, team, shown, end: () => scope.stop() }
}

test('an answer that is quick takes the place of the one before, without a gap', async () => {
  const { data, team, shown, end } = ask()
  team.value = 'HW'
  await wait(50)
  expect(shown.value).toEqual({ of: 'all' })
  data.value = { of: 'HW' }
  expect(shown.value).toEqual({ of: 'HW' })
  await wait(450)
  expect(shown.value).toEqual({ of: 'HW' })
  end()
})

test('one that takes long, or does not come, leaves nothing of the other team on the page', async () => {
  const { data, error, team, shown, end } = ask()
  team.value = 'HW'
  await wait(450)
  expect(shown.value).toBeUndefined()
  data.value = { of: 'HW' }
  expect(shown.value).toEqual({ of: 'HW' })
  team.value = 'APP'
  error.value = new Error('500')
  expect(shown.value).toBeUndefined()
  // What fails while it is only read again stays, as everywhere.
  error.value = undefined
  data.value = { of: 'APP' }
  error.value = new Error('500')
  expect(shown.value).toEqual({ of: 'APP' })
  end()
})
