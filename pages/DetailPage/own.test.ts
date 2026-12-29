import { expect, test } from 'bun:test'
import { nextTick, ref } from 'vue'
import { useBeside, usePassing } from './own'

test('what stands under a name is theirs, whichever of the two reads comes first', async () => {
  const [data, error, id, seen] = [ref<string | undefined>('of a'), ref<Error | undefined>(), ref('a'), ref('a')]
  const { data: shown, loading } = useBeside({ data, error }, () => id.value, () => seen.value)
  // The record of the next one is there before their figures.
  id.value = 'b'
  await nextTick()
  expect(shown.value).toBe('of a')
  seen.value = 'b'
  await nextTick()
  expect([shown.value, loading.value]).toEqual([undefined, true])
  data.value = 'of b'
  await nextTick()
  expect(shown.value).toBe('of b')
  // Their figures are there before the record.
  id.value = 'c'
  data.value = 'of c'
  await nextTick()
  expect(shown.value).toBe('of b')
  seen.value = 'c'
  await nextTick()
  expect(shown.value).toBe('of c')
})

test('on the way to the next one nothing is done from the first moment, and only a long way is told', async () => {
  const [seen, id] = [ref<string | undefined>(), ref('a')]
  const { passing, late } = usePassing(() => seen.value, () => id.value)
  // Nobody stands there yet.
  expect(passing.value).toBe(false)
  seen.value = 'a'
  id.value = 'b'
  await nextTick()
  expect([passing.value, late.value]).toEqual([true, false])
  seen.value = 'b'
  await nextTick()
  await Bun.sleep(450)
  expect([passing.value, late.value]).toEqual([false, false])
  id.value = 'c'
  await nextTick()
  await Bun.sleep(450)
  expect(late.value).toBe(true)
  seen.value = 'c'
  await nextTick()
  expect(late.value).toBe(false)
})
