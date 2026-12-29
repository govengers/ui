// An entry taken apart and put together again: the parts of every document give the same postings, and a
// slip with stamps on it splits the way the tax adviser wants it.
import { expect, test } from 'bun:test'
import { splitOfR3 } from '../seed'
import { sum } from './money'
import { startRows } from './opening'
import { owedTo, partsOf, postParts } from './parts'
import type { Posting } from './types'
import { boxesOf, formLines, isBlank, vatFigures, wholeForm } from './vat'

const { entries } = startRows()
const sorted = (postings: readonly Posting[]): string[] => postings.map(({ no, amount }) => `${no} ${amount}`).sort()

test('every bill, slip and month end entry comes back as it was', () => {
  const mine = entries.filter(({ source }) => ['bill', 'receipt', 'payroll', 'assets'].includes(source))
  expect(mine.length).toBeGreaterThan(15)
  for (const { id, postings } of mine) {
    const { kept, parts } = partsOf(postings)
    expect([id, sum(parts.map(({ amount }) => amount))]).toEqual([id, owedTo(kept)])
    expect([id, ...sorted(postParts(kept, parts))]).toEqual([id, ...sorted(postings)])
  }
})

test('the slip with stamps: 45.00 without tax, 44.25 with it', () => {
  const { kept, parts } = partsOf(entries.find(({ id }) => id === 'e-r3')!.postings)
  expect({ kept, parts }).toEqual({ kept: [{ no: '1730', amount: -8925 }], parts: [{ no: '4930', tax: 'V19', amount: 8925 }] })
  const split = postParts(kept, [{ no: '4910', tax: 'none', amount: 4500 }, { no: '4930', tax: 'V19', amount: 4425 }])
  expect(sorted(split)).toEqual(sorted([...splitOfR3, ...kept]))
  expect(partsOf(split).parts).toEqual([{ no: '4910', tax: 'none', amount: 4500 }, { no: '4930', tax: 'V19', amount: 4425 }])
})

// The code was worked out from the account: opened again, the tax went over to the other part.
test('a part keeps the tax somebody gave it, whatever is usual for its account', () => {
  const { kept } = partsOf(entries.find(({ id }) => id === 'e-r3')!.postings)
  const split = [{ no: '4910', tax: 'V19', amount: 4500 }, { no: '4930', tax: 'none', amount: 2425 }, { no: '4930', tax: 'V7', amount: 2000 }] as const
  const postings = postParts(kept, split)
  expect(partsOf(postings)).toEqual({ kept, parts: [...split] })
  expect(sorted(postParts(kept, partsOf(postings).parts))).toEqual(sorted(postings))
})

// Rounded part by part the tax was a cent less than on the paper, and so was what the tax office gives back.
test('splitting a bill leaves its tax as the paper has it: the largest part takes the cent', () => {
  const { kept } = partsOf(entries.find(({ id }) => id === 'e-b02')!.postings)
  const split = [{ no: '4930', tax: 'V19', amount: 20000 }, { no: '3400', tax: 'V19', amount: 130476 }] as const
  const postings = postParts(kept, split)
  expect(owedTo(kept)).toBe(150476)
  expect(postings.slice(0, 3)).toEqual([{ no: '4930', amount: 16807, taxed: { tax: 'V19', amount: 3193 } }, { no: '3400', amount: 109643, taxed: { tax: 'V19', amount: 20833 } }, { no: '1576', amount: 24026 }])
  expect(partsOf(postings).parts).toEqual([...split])
})

test('the whole form: every line once, in its order, with its numbers; most of them blank here', () => {
  expect(wholeForm.map(({ line }) => Number(line))).toEqual([...Array.from({ length: 24 }, (_, index) => index + 13), 38, 39, 40, 41, 42, 43, 44, 46, 47, 49])
  const fields = wholeForm.flatMap((line) => line.fields)
  expect(new Set(fields).size).toBe(fields.length)
  expect([['13', '30', '38', '40', '16'].map((line) => boxesOf(wholeForm.find((each) => each.line === line)!))]).toEqual([[{ base: '81' }, { base: '46', tax: '47' }, { tax: '66' }, { tax: '62' }, { base: '35', tax: '36' }].map((boxes) => ({ tax: undefined, ...boxes }))])
  expect(wholeForm.filter((line) => !isBlank(line, vatFigures(entries, '2026-11'))).map(({ line }) => line)).toEqual(formLines.map(({ line }) => line))
  expect(wholeForm.filter((line) => !isBlank(line, vatFigures(entries, '2026-10'))).map(({ line }) => line)).toEqual(['13', '14', '30', '38', '41'])
})
