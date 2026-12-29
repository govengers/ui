// The heading goes on saying what was put down until the read has it, also while the next one is in the hand.
import { expect, test } from 'bun:test'
import { nextTick, ref } from 'vue'
import { useHand } from './hand'

test('put down it stays said until the read has it; the next one in the hand and let go changes nothing of that', async () => {
  const read = ref(0)
  const { inHand, hold, save } = useHand<string>(() => read.value)
  hold(['a to Monday'])
  let answer = (_: string): void => undefined
  const saved = save(() => new Promise<string>((resolve) => { answer = resolve }))
  hold(undefined)
  expect(inHand.value).toEqual(['a to Monday'])
  hold(['a to Tuesday'])
  expect(inHand.value).toEqual(['a to Tuesday', 'a to Monday'])
  hold(undefined)
  expect(inHand.value).toEqual(['a to Monday'])
  answer('done')
  await nextTick()
  expect(inHand.value).toEqual(['a to Monday'])
  read.value += 1
  await saved
  expect(inHand.value).toBeUndefined()
})

test('refused, it is no longer said', async () => {
  const { inHand, hold, save } = useHand<string>(() => 0)
  hold(['b'])
  await expect(save(() => Promise.reject(new Error('no')))).rejects.toThrow('no')
  expect(inHand.value).toBeUndefined()
})
