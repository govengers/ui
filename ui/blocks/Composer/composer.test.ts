import { expect, test } from 'bun:test'
import { behind, find, uploading, type ComposerTrigger } from './composer'

const people: ComposerTrigger = { sign: '@', label: 'People', options: [{ value: '1', label: 'Leyla Sandkamp' }, { value: '2', label: 'Bo Li' }] }
const commands: ComposerTrigger = { sign: '/', label: 'Commands', first: true, options: [{ value: 'new', label: 'New conversation' }] }
const at = (text: string, caret = text.length) => {
  const found = behind(text, caret, [people, commands])
  return found && `${found.trigger.sign}${found.start}:${found.query}`
}

test('a sign counts behind a space or at the start, with the name typed since, spaces included', () => {
  expect(at('@')).toBe('@0:')
  expect(at('Ask @ley')).toBe('@4:ley')
  expect(at('Ask @Leyla San')).toBe('@4:Leyla San')
  expect(at('(@bo')).toBe('@1:bo')
  expect(at('Ask @ley about it', 8)).toBe('@4:ley')
})

test('an address, a finished name and a sign lines ago open nothing', () => {
  expect(at('leyla@bakery')).toBeUndefined()
  expect(at('Ask @Leyla ')).toBeUndefined()
  expect(at('@ley\nand then')).toBeUndefined()
  expect(at('@one two three four')).toBeUndefined()
})

test('commands only stand at the very start', () => {
  expect(at('/ne')).toBe('/0:ne')
  expect(at('this / that')).toBeUndefined()
})

test('the options are matched here or found by a function, eight at the most, the others counted', async () => {
  expect((await find({ trigger: people, start: 0, query: 'bo' })).options.map((option) => option.label)).toEqual(['Bo Li'])
  const many = Array.from({ length: 30 }, (_, index) => ({ value: String(index), label: `Order ${index}` }))
  const { options, more } = await find({ trigger: { sign: '#', label: 'Orders', options: async () => many }, start: 0, query: '' })
  expect([options.length, more]).toEqual([8, 22])
})

test('a file that failed is not on its way any more', () => {
  expect(uploading([{ id: 'a', label: 'a.pdf', progress: 0.4 }])).toBe(true)
  expect(uploading([{ id: 'a', label: 'a.pdf', progress: 1 }, { id: 'b', label: 'b.pdf', progress: 0.4, error: 'Larger than 20 MB.' }, { id: 'c', label: 'Order SO-10418' }])).toBe(false)
})
