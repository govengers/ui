import { expect, test } from 'bun:test'
import { nextTick, ref } from 'vue'
import { useBeside } from './own'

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
