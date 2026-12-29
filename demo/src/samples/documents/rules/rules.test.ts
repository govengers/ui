// The rules on the first morning: what is checked, what changed, how long things are kept, what is found.
import { describe, expect, test } from 'bun:test'
import { openArchive } from '../testing'
import { checksOf } from './checks'
import { changesBetween, effectOf, placesOf, wordsBefore } from './compare'
import { missingIn } from './complete'
import { stillInForce } from './force'
import { recognise } from './recognise'
import { keepUntil } from './retention'
import { filterOf, passagesOf, wordsOf } from './search'

const archive = openArchive()
const desk = archive.read('desk').items
const item = (id: string) => desk.find(({ document }) => document.id === id)!

describe('the desk', () => {
  test('nine wait: four to approve by date, five to file as they came', () => {
    expect(desk.map(({ document, task }) => `${document.id} ${task}`)).toEqual(['DOC-1187 approve', 'DOC-0412 approve', 'DOC-0988 approve', 'DOC-1186 approve', 'DOC-1189 file', 'DOC-1190 file', 'DOC-1191 file', 'DOC-1192 file', 'DOC-1193 file'])
    expect(archive.read('counts').desk).toBe(9)
    expect(archive.read('desk').next).toMatchObject({ person: { name: 'Marta Wieczorek' }, count: 3 })
  })
  test('the overhaul is 288.00 above the offer because of three hours; two other checks passed', () => {
    const { checks, names } = item('DOC-1187')
    expect(checks.map(({ id, ok }) => [id, ok])).toEqual([['offer', false], ['account', true], ['order', true]])
    expect(checks[0]).toMatchObject({ more: 28_800, lines: [{ block: 'line-4', billed: 22, offered: 19, unit: 'h' }] })
    expect(names[checks[0]!.document!]).toBe('Offer overhaul compressor 2')
  })
  test('the forklift lease passes all its checks', () => expect(item('DOC-1186').checks.map(({ id, ok }) => [id, ok])).toEqual([['account', true], ['order', true], ['usual', true]]))
  test('an invoice with another bank account is found, and nothing is said about a page that cannot be read', () => {
    const bill = item('DOC-1186').document
    const account = (paper: string | null) => checksOf(bill, { documents: archive.engine.context.tables.documents, versions: archive.engine.context.tables.versions.map((version) => (version.document === bill.id ? { ...version, paper } : version)) }).find(({ id }) => id === 'account')?.ok
    const papers = new Map(archive.engine.context.tables.versions.map((version) => [version.document, version.paper]))
    expect(account(papers.get(bill.id)!)).toBe(true)
    expect(account(papers.get('DOC-1187')!)).toBe(false)
    expect(account(null)).toBeUndefined()
  })
  test('it says how many earlier invoices name the same account, not how many there are', () => {
    const bill = item('DOC-1186').document
    const { documents, versions } = archive.engine.context.tables
    const count = (paper: (own: string | null, index: number) => string | null) => {
      const earlier = documents.filter(({ id, type, partner }) => id !== bill.id && type === 'invoice' && partner === bill.partner).map(({ id }) => id)
      return checksOf(bill, { documents, versions: versions.map((version) => (earlier.includes(version.document) ? { ...version, paper: paper(version.paper, earlier.indexOf(version.document)) } : version)) }).find(({ id }) => id === 'account')?.count
    }
    const all = count((own) => own)!
    expect(all).toBeGreaterThan(2)
    expect(count((own, index) => (index === 0 ? null : own))).toBe(all - 1)
  })
  test('the five papers of the post are five situations', () => {
    expect(item('DOC-1189').document.fields.every(({ unsure }) => unsure === undefined)).toBe(true)
    expect(item('DOC-1190').document.pages).toBe(3)
    expect(item('DOC-1191').document).toMatchObject({ type: null, fields: [] })
    expect(item('DOC-1192').document.fields.filter(({ unsure }) => unsure !== undefined).map(({ key, value }) => [key, value])).toEqual([['nextInspection', '2029-01-08']])
    expect(item('DOC-1193').document.duplicateOf).toBe('DOC-1186')
  })
})

describe('comparing versions', () => {
  test('the landlord changed five clauses', () => {
    const { from, to, list } = item('DOC-0412').changes!
    expect([from, to]).toEqual([3, 4])
    expect(list.map(({ heading, kind, places: [place] }) => (kind === 'changed' ? `${heading}: ${place!.before} to ${place!.after}` : `${heading}: ${kind}`))).toEqual(['Rent: 18,400.00 to 19,136.00', 'Term: 2030 to 2032', 'Notice: twelve to six', 'Option to extend: removed', 'Roof: added'])
    expect(list.map(({ effect }) => effect)).toEqual([{ kind: 'money', by: 73_600, share: 0.04, monthly: true }, { kind: 'later', months: 24 }, { kind: 'longer', months: -6 }, null, null])
  })
  test('the instruction has a new assembly point and a new number', () => expect(item('DOC-0988').changes!.list.map(({ heading, places }) => `${heading}: ${places.map(({ after }) => after).join(', ').slice(0, 18)}`)).toEqual(['When the alarm sounds: car park at gate 2', 'Technician on duty: +49 4931 80447-99']))
  test('the same text has no changes, one word is one word', () => {
    expect(changesBetween('instruction:power', 'instruction:power')).toEqual([])
    expect(placesOf('until 31 March 2030.', 'until 31 March 2032.')).toEqual([{ before: '2030', after: '2032', lead: '31 March', tail: '' }])
  })
  test('of a clause with two days each has what stood in its own place', () => {
    const term = changesBetween('lease:1', 'lease:4').find(({ id }) => id === '3')!
    expect(wordsBefore(term, '1 April 2027')).toBe('1 April 2022')
    expect(wordsBefore(term, '31 March 2032')).toBe('31 March 2027')
    // The other place of it changed, this one not.
    expect(wordsBefore(changesBetween('lease:3', 'lease:4').find(({ id }) => id === '3')!, '1 April 2027')).toBe('1 April 2027')
    expect(wordsBefore(changesBetween('lease:1', 'lease:4').find(({ id }) => id === '4')!, 'six months')).toBe('twelve months')
  })
  test('two places in a clause stay two', () => {
    expect(placesOf('The rent is 17,650.00 EUR from 1 April 2022.', 'The rent is 17,900.00 EUR from 1 April 2027.')).toEqual([{ before: '17,650.00', after: '17,900.00', lead: '', tail: 'EUR' }, { before: '2022', after: '2027', lead: '1 April', tail: '' }])
  })
})

describe('whether a folder is complete', () => {
  const { documents } = archive.engine.context.tables
  test('of everything that comes every month one bill is missing, and it lies on the desk', () => expect(missingIn(documents, '2027-01-12')).toEqual([{ title: 'Electricity December 2026', folder: 'invoices-2026', waiting: 'DOC-1189' }]))
  test('filed in another folder than the others of its year it is said where it lies', () => {
    const strayed = documents.map((document) => (document.title === 'Electricity November 2026' ? { ...document, folder: 'offers' } : document))
    const { id } = documents.find(({ title }) => title === 'Electricity November 2026')!
    expect(missingIn(strayed, '2027-01-12')).toEqual([{ title: 'Electricity November 2026', folder: 'invoices-2026', waiting: null, lies: { document: id, folder: 'offers' } }, { title: 'Electricity December 2026', folder: 'invoices-2026', waiting: 'DOC-1189' }])
  })
  test('two that went astray together are both said, and the one that is missing is looked for where most are', () => {
    const names = ['Electricity October 2026', 'Electricity November 2026']
    const strayed = documents.map((document) => (names.includes(document.title) ? { ...document, folder: 'offers' } : document))
    expect(missingIn(strayed, '2027-01-12').map(({ title, folder, lies }) => [title, folder, lies?.folder])).toEqual([...names.map((title) => [title, 'invoices-2026', 'offers']), ['Electricity December 2026', 'invoices-2026', undefined]] as never)
  })
  test('where no folder has most of a year, none is the wrong one', () => {
    const months = ['January', 'February', 'March', 'April', 'May', 'June']
    const papers = months.map((month, index) => ({ id: `DOC-${index}`, title: `Log ${month} 2026`, partner: null, folder: index < 3 ? 'one' : 'other', trashedAt: null }))
    expect(missingIn(papers, '2026-07-02')).toEqual([])
  })
  test('a month that is not over yet has nothing to miss; a letter that came once does not come again', () => expect(missingIn(documents, '2026-06-15')).toEqual([]))
  const logs = (...months: string[]) => months.map((month, index) => ({ id: `DOC-${index}`, title: `Log ${month}`, partner: null, folder: 'logs', trashedAt: null }))
  const half = ['January 2026', 'February 2026', 'March 2026', 'April 2026', 'May 2026', 'June 2026']
  test('a gap in the middle is one, too', () => expect(missingIn(logs(...half, 'August 2026'), '2026-09-02').map(({ title }) => title)).toEqual(['Log July 2026']))
  test('what has not come for a quarter has ended', () => {
    expect(missingIn(logs(...half), '2026-09-02').map(({ title }) => title)).toEqual(['Log July 2026', 'Log August 2026'])
    expect(missingIn(logs(...half), '2026-11-02')).toEqual([])
  })
})

test('a saved "today" is the day it is asked on, and days that were chosen stay', () => {
  const [today, chosen] = [{ from: '2027-01-12', to: '2027-01-12', calendar: 'today' as const }, { from: '2027-01-12', to: '2027-01-12' }]
  const asked = (days: typeof today | typeof chosen, on: string): string => JSON.stringify(filterOf([{ key: 'date', values: [], days }], on))
  expect(asked(today, '2027-01-12')).toContain('2027-01-12')
  expect(asked(today, '2027-01-13')).not.toContain('2027-01-12')
  expect(asked(chosen, '2027-01-13')).toBe(asked(chosen, '2027-01-12'))
})

describe('which version counts', () => {
  const versions = [1, 2, 3].map((number) => ({ document: 'DOC-1', number, agreed: number < 3 || undefined }) as const)
  const at = (state: 'draft' | 'inApproval' | 'sentBack' | 'approved' | 'filed', version = 3) => stillInForce({ id: 'DOC-1', state, version }, versions)
  test('while the new one is written, asked for or sent back it is the last agreed one', () => expect([at('draft'), at('inApproval'), at('sentBack')]).toEqual([2, 2, 2]))
  test('once the new one is approved it counts, and nothing has to be said', () => expect([at('approved'), at('filed')]).toEqual([null, null]))
  test('where none was agreed yet there is none', () => expect(stillInForce({ id: 'DOC-2', state: 'inApproval', version: 3 }, versions)).toBeNull())
})

describe('what a change comes to', () => {
  test('one amount in place of another, a day, a length of time', () => {
    expect(effectOf('Total EUR 1,061.48', 'Total EUR 1,248.31')).toEqual({ kind: 'money', by: 18_683, share: 18_683 / 106_148, monthly: false })
    expect(effectOf('from 5 March 2026', 'from 5 January 2026')).toEqual({ kind: 'later', months: -2 })
    expect(effectOf('once by five years', 'once by 3 years')).toEqual({ kind: 'longer', months: -24 })
  })
  test('where two of a kind differ, or the days alone, somebody has to read it', () => {
    expect(effectOf('from 1 April 2022 until 31 March 2027', 'from 1 April 2027 until 31 March 2030')).toBeNull()
    expect(effectOf('by 5 March 2026', 'by 9 March 2026')).toBeNull()
    expect(effectOf('gate 1', 'gate 2')).toBeNull()
  })
})

describe('how long it is kept', () => {
  const { groups, due, held, next } = archive.read('retention')
  test('55 are due, two of them on hold; 99 fall due next year', () => {
    expect([due, held]).toEqual([55, 2])
    expect(Object.fromEntries(groups.filter(({ documents }) => documents.length > 0).map(({ id, documents }) => [id, documents.length]))).toEqual({ vouchers: 36, letters: 18, accounts: 1 })
    expect(next).toEqual({ day: '2027-12-31', count: 99 })
    expect(Object.fromEntries(groups.flatMap(({ id, next: after }) => (after?.day === '2027-12-31' ? [[id, after.count]] : [])))).toEqual({ vouchers: 48, letters: 14, accounts: 1, logs: 36 })
  })
  test('the year of the document counts, for a contract the year it ends; a running one has no end', () => {
    const base = { endsOn: null, keepLonger: null }
    expect(keepUntil({ ...base, type: 'invoice', date: '2026-12-03' }, '2027-01-12')).toBe('2034-12-31')
    expect(keepUntil({ ...base, type: 'contract', date: '2024-12-12', endsOn: '2026-12-31' }, '2027-01-12')).toBe('2032-12-31')
    expect(keepUntil({ ...base, type: 'lease', date: '2022-03-12', endsOn: '2027-03-31' }, '2027-01-12')).toBeNull()
    expect(keepUntil({ ...base, type: 'dataSheet', date: '2021-11-25' }, '2027-01-12')).toBeNull()
  })
})

describe('the search', () => {
  const search = (q: string) => archive.read('search', { q })
  test('looks through all 681, finds a phrase with its page, and needs no accents or capitals', () => {
    const { searched, hits } = search('"notice period"')
    expect(searched).toBe(681)
    expect(hits.length).toBeGreaterThan(6)
    expect(hits.find(({ document }) => document.id === 'DOC-0412')!.passages[0]).toMatchObject({ page: 1, block: '4.1' })
    expect(search('KALTETECHNIK overhaul').hits.map(({ document }) => document.title)).toContain('Invoice RE-27-0118')
  })
  test('marks stand where the words stand', () => {
    const [passage] = passagesOf('lease:4', wordsOf('"six months"'))
    expect(passage!.marks.map(([start, end]) => passage!.text.slice(start, end))).toEqual(['six months'])
    expect(wordsOf('water "roof drain" café')).toEqual(['roof drain', 'water', 'cafe'])
    // "in" is not in "begins", and what fits better comes first.
    const both = passagesOf('lease:4', wordsOf('notice in writing'))
    expect(both[0]!.text).toContain('Notice must be given in writing')
    expect(both.flatMap(({ text, marks }) => marks.map(([from]) => text.slice(0, from).at(-1) ?? ' ')).every((before) => !/[a-z]/i.test(before))).toBe(true)
  })
  test('a word is found where one begins, and the letterhead is no passage where there is another', () => {
    const lease = search('lease')
    // Every invoice says "Please".
    expect(lease.hits.flatMap(({ passages }) => passages).every(({ text, marks }) => marks.every(([start, end]) => /^lease$/i.test(text.slice(start, end)) && !/\p{L}/u.test(text[start - 1] ?? ' ')))).toBe(true)
    expect(lease.documents).toBeLessThan(110)
    expect(search('invoice').documents).toBeGreaterThan(300)
    expect(search('invoice harkemper').hits.every(({ passages }) => passages.length === 1 || passages.every(({ block }) => block !== 'from'))).toBe(true)
    expect(search('invoice harkemper').hits.flatMap(({ passages }) => passages).some(({ block }) => block === 'from')).toBe(false)
    expect(search('"Harkemper Kältetechnik GmbH"').hits.some(({ passages: [first] }) => first!.block === 'from')).toBe(true)
  })
  test('the saved searches count by themselves', () => expect(Object.fromEntries(archive.read('savedSearches').map(({ id, count }) => [id, count]))).toEqual({ 'leases-ending': 2, 'large-waiting': 3, 'inspections-due': 6, 'letters-tessmer': 7 }))
})

test('a file name tells its type, sender and day, or nothing', () => {
  expect(recognise('Rechnung_Harkemper_2027-01-09.pdf')).toEqual({ title: 'Rechnung Harkemper 2027-01-09', type: 'invoice', partner: 'harkemper', date: '2027-01-09' })
  expect(recognise('IMG_4471.jpeg')).toEqual({ title: 'IMG 4471', type: null, partner: null, date: null })
})
