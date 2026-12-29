// The guided story by script: it is pressed through the way the Tour does it, and shows the figures
// the specification promises for it. The bank and the tax office take their time, so this does too.
import { describe, expect, test } from 'bun:test'
import { settle, until } from '../../../../scripts/test/mount'
import { storyTexts } from './messages/story'
import { books } from './state/books'
import { bank, figuresOf } from './state/derived'
import { story } from './story'
import { all, key, open, words } from './testing'

const money = (cents: number): string => (cents / 100).toLocaleString('en', { minimumFractionDigits: 2 })
/** Where the books stand when a step begins: ledger, open lines, what November costs. */
const stand = (): string[] => [bank.value.ledger, bank.value.open, figuresOf('2026-11')['83'] ?? 0].map(money)

test('every sentence stands in both languages, names the same figures, and none is left over', () => {
  for (const [name, english] of Object.entries(storyTexts.en)) {
    const german = storyTexts.de[name as keyof typeof storyTexts.de]
    const figures = (text: string): string[] => [...text.matchAll(/\{\w+\}/g)].map(([each]) => each).sort()
    expect([name, figures(german)]).toEqual([name, figures(english)])
  }
  // The goal is no step, and seven steps have other words for who went their own way.
  expect(story.steps).toHaveLength(Object.keys(storyTexts.en).length - 8)
})

describe('the minute', () => {
  test('from ten open bank lines to a filed return, with the figures that were promised', async () => {
    const { root, story: run, router } = await open()
    // As at a desk: no step to open the first line that is left, for it is open already.
    const steps = story.steps.filter(({ when }) => when?.() ?? true)
    expect(steps).toHaveLength(20)
    const seen: Record<number, { text: string; stand: string[] }> = {}
    await run!.start()
    for (let step = 1; step <= steps.length; step++) {
      // Waits for the tax office and goes on by itself.
      if (steps[step - 1]!.wait) continue
      await until(() => !run!.lost.value)
      expect([step, run!.current.value?.number, run!.lost.value]).toEqual([step, step, false])
      seen[step] = { text: run!.current.value!.text, stand: stand() }
      await run!.go()
      // The runner hears what was pressed and goes on once the next target is there.
      for (let turn = 0; turn < 800 && (run!.current.value?.number === step || run!.current.value?.wait); turn++) await new Promise((resolve) => setTimeout(resolve, 10))
      await settle(4)
    }
    expect(run!.done.value).toBe(true)

    // Confirm, confirm the clear ones, the fuel, ask, two more, and what Jonas knows.
    expect([2, 3, 4, 7, 8, 9, 10].map((step) => seen[step]!.stand.slice(0, 2))).toEqual([
      ['19,468.96', '-1,754.66'], ['21,801.36', '-4,087.06'], ['13,972.27', '3,742.03'], ['13,885.87', '3,828.43'], ['17,455.87', '258.43'], ['17,214.30', '500.00'], ['17,714.30', '0.00'],
    ])
    // The bill changes what is to be paid.
    expect([seen[11]!.stand[2], seen[13]!.stand[2]]).toEqual(['2,620.31', '2,270.33'])
    expect([1, 2, 3, 5, 8, 9, 11, 12, 13, 14, 19, 20].map((step) => seen[step]!.text)).toEqual([
      'The VAT return for November is due on Thursday, and 10 bank lines are not reconciled yet. Ledger plus open lines is always the bank statement, 17,714.30.',
      '2,332.40 came in for an invoice of 2,380.00. The 47.60 between them are the 2\u00a0% discount this customer was promised. The entry is written already: confirm it.',
      '5 more leave no doubt: a number, a rule or a balance fits. Take them in one press.',
      '500.00 from Marten Ahlers, and nobody here knows him. Do not guess, ask.',
      'The text names no bill, but supplier and amount are those of November\'s electricity. Confirm it, and only the question is left.',
      'Jonas knows him: he pays for Café Zwieback, but only a part. 690.00 of that invoice stay open. Confirm it.',
      '2,620.31 to pay, and one bill of November is not in it yet. Open it.',
      'This was read from the paper: 2,191.98, of which 349.98 is VAT. Approve it.',
      'Those 349.98 are taken off: 2,270.33 to pay. Line 38 opens to every bill behind it, this one among them.',
      'The question from Ines may stay open: if the answer changes a figure, the return is corrected. The tick says that somebody has looked at the figures.',
      'The tax office takes the 2,270.33 by itself on 10.12.2026.',
      'With the ticked bills paid the account is lowest on 04.01.2027: 2,167.87, if customers pay on time. The rest is yours to try.',
    ])
    expect(books.periods['2026-11']).toMatchObject({ state: 'filed', ticket: 'demo-2026-11-0001' })
    // It ends on the page that shows what follows from it.
    expect(router.currentRoute.value.path).toBe('/bills/pay')
    expect(words(root.querySelector('.direct'))).toContain('VAT for November10.12.20262,270.33')
  }, 40_000)

  test('left half way it leaves a working application, and all of it can be taken back', async () => {
    const { root, story: run } = await open()
    const before = stand()
    await run!.start()
    for (let step = 1; step <= 6; step++) {
      await run!.go()
      for (let turn = 0; turn < 200 && run!.current.value?.number === step; turn++) await new Promise((resolve) => setTimeout(resolve, 10))
    }
    run!.stop()
    expect(all(root, '.ui-item')).toHaveLength(2)
    for (let press = 0; press < 4; press++) await key('z', { code: 'KeyZ', ctrlKey: true })
    expect([stand(), all(root, '.ui-item').length]).toEqual([before, 10])
  }, 20_000)
})
