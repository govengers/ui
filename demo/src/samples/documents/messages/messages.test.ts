// The German texts speak to one of us, as the pieces do: du. Only the page behind a link speaks to
// somebody outside.
import { expect, test } from 'bun:test'
import { messages } from '.'
import { stopped } from '../words'

const textsOf = (node: unknown, path: string): [string, string][] => (typeof node === 'string' ? [[path, node]] : Object.entries(node as object).flatMap(([key, value]) => textsOf(value, `${path}.${key}`)))
const [en, de] = [textsOf(messages.en['documents'], ''), textsOf(messages.de['documents'], '')]

test('both languages say the same things, with the same figures and names in them', () => {
  const holes = (text: string): string[] => [...new Set(text.match(/\{\w+\}/g))].sort()
  expect(de.map(([path]) => path)).toEqual(en.map(([path]) => path))
  // A word order that needs the name only in one of the two is fine; a hole nobody fills is not.
  for (const [index, [path, text]] of de.entries()) expect([path, holes(text).filter((hole) => !en[index]![1].includes(hole))]).toEqual([path, []])
})

test('the German ones say du, and Sie only to somebody outside', () => {
  const formal = de.filter(([path, text]) => !path.includes('.guest.') && /[\wäöüß,;:–-]+ (?:Sie|Ihnen|Ihre?[nmrs]?)\b/.test(text))
  expect(formal).toEqual([])
  expect(de.filter(([path, text]) => path.includes('.guest.') && /\b(?:du|dich|dir|dein\w*)\b/i.test(text))).toEqual([])
})

test('a day with a short month, or a reason that is a sentence, ends with one full stop', () => {
  expect(stopped('Fällig 20. Jan..')).toBe('Fällig 20. Jan.')
  expect(stopped('Grund der Sperre: Schadensfall 2020, noch offen.. Danach')).toBe('Grund der Sperre: Schadensfall 2020, noch offen. Danach')
})
