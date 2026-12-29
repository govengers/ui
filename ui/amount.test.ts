// amount: what people write into a field for a number, in six languages, and what must not be guessed.
import { describe, expect, test } from 'bun:test'
import { currencyDigits, formatAmount, isForeign, isSum, parseAmount } from './amount'

const read = (locale: string, digits = 2) => (text: string) => parseAmount(text, locale, digits)

describe('one number', () => {
  test.each([
    ['de', '1.234,5', 123450], ['de', '1234.5', 123450], ['de', '1234,5', 123450], ['de', '1.234', 123400], ['de', '12.5', 1250], ['de', '0.125', 13], ['de', '1.234.567,89', 123456789],
    ['de', '12500.75', 1250075], ['de', '1234.567', 123457], ['de', ',5', 50], ['de', '5,', 500],
    ['en', '1,234.5', 123450], ['en', '1.234,5', 123450], ['en', '1234,5', 123450], ['en', '1,234', 123400], ['en', '1.234', 123], ['en', '1.234.567', 123456700],
    ['fr', '1 234,50', 123450], ['fr', '1\u202f234,50 €', 123450], ['de-CH', "1'234.50", 123450], ['de-CH', '1’234.50', 123450], ['en-IN', '12,34,567.80', 123456780],
    ['ja', '1,234', 123400],
  ])('%s: %s', (locale, text, units) => expect(read(locale)(text)).toBe(units))

  test('with its currency, in front or behind, and from a copied cell', () => {
    expect(['1.234,50 €', '€1.234,50', 'EUR 1.234,50', '1.234,50 EUR', '\u200e1.234,50\u00a0€'].map(read('de'))).toEqual(Array(5).fill(123450))
  })
  test('below zero, as people and as bookkeepers write it', () => {
    expect(['-120', '\u2212120,00', '120,00-', '(120,00)', '-€120', '- 120'].map(read('de'))).toEqual(Array(6).fill(-12000))
    expect(Object.is(read('de')('-0'), 0)).toBe(true)
  })
  test('a price without cents is no negative one', () => {
    expect(['120,-', '1.200,--', '50,- €', '50,\u2013', '-50,-', '3*12,-'].map(read('de'))).toEqual([12000, 120000, 5000, 5000, -5000, 3600])
    expect(['120.-', "1'200.-", '1.234,-'].map(read('de-CH'))).toEqual([12000, 120000, 123400])
    // Nor is it one in the middle of a sum.
    expect(['120,-+20,-', '120,-- + 20,--', '120,--20,-', '2*(120,-+20,-)'].map(read('de'))).toEqual([14000, 14000, 10000, 28000])
    expect(isSum('120,-+20,-')).toBe(true)
  })
  test('with its sign where the mark stands, and never with one that is just dropped', () => {
    expect(['12€50', '1.234€50', '3€50+4€50'].map(read('de'))).toEqual([1250, 123450, 800])
    expect(['1€234', '12 €50', '45€ 44€', '€45€44', '45€44€', 'EUR 45€44', '45 € €44', '45€€44', '45 € € 44 €'].map(read('de'))).toEqual(Array(9).fill(undefined))
    // The sign says which mark is the decimal one, so the other one parts thousands in every language.
    expect(['1.234€50', '1,234€50', '(1.234€50)'].flatMap((text) => ['de', 'en'].map((locale) => read(locale)(text)))).toEqual([123450, 123450, 123450, 123450, -123450, -123450])
    expect(['45 € + €44', '€45 - 5 €'].map(read('de'))).toEqual([8900, 4000])
  })
  test('one cell, not two, whatever signs stand between them', () => {
    expect(['€1  €125.00', '€1 €125.00', '1 €  125 €', '45  €  2.50'].map(read('en'))).toEqual([undefined, undefined, undefined, undefined])
    expect(['45\t125.00', '45\n125.00', '45  2.50', '45.00\r\n'].map(read('en'))).toEqual([undefined, undefined, undefined, 4500])
    // Also where something invisible stands between them, or figures of another keyboard.
    expect(['45  \u200b125', '１２３  ４５６', '١٢٣  ٤٥٦'].map(read('en'))).toEqual([undefined, undefined, undefined])
  })
  test('from a Japanese or an Arabic keyboard', () => {
    expect(['１，２３４', '＋５００', '￥1,234'].map(read('ja', 0))).toEqual([1234, 500, 1234])
    expect(['١٬٢٣٤٫٥', '۱۲٫۵', '1,234.5'].map(read('ar-EG'))).toEqual([123450, 1250, 123450])
    // Their marks say themselves what they are, on a German page, too.
    expect(['١٬٠٠٠', '١٬٢٣٤٫٥', '٫٥'].map(read('de'))).toEqual([100000, 123450, 50])
  })
  test('rounds half up on the digits, not on a binary fraction', () => {
    expect(['1.005', '2.675', '-1.005'].map(read('en'))).toEqual([101, 268, -101])
    expect(['1,0125', '1.5'].map(read('de', 4))).toEqual([10125, 15000])
    expect(read('ja', 0)('1,234.6')).toBe(1235)
  })
  test('nothing is null, no number is undefined: nobody guesses', () => {
    expect(['', '  ', '\u200b', '€', 'EUR', '-'].map(read('de'))).toEqual([null, null, null, undefined, undefined, undefined])
    for (const text of ['abc', '12abc', '28.12.2026', '2026-12-28', '28-12-2026', '1.23.456', '1,2,3', '12 34', '-', '(', '1..2', '10:30', '19%', '99999999999999999']) expect([text, read('de')(text)]).toEqual([text, undefined])
    expect(read('en')('12/28/2026')).toBeUndefined()
    for (const text of ['12-28-2026', '12-03-26', '28-12-26', '26-12-28', '12–03–26', '12/03/26']) for (const locale of ['de', 'en']) expect([text, read(locale)(text)]).toEqual([text, undefined])
  })
  test('what can be no date is a sum, and so is one that is written like a sum', () => {
    expect(['1000-50-25', '2000-50-25', '1000-5-2', '120-30-5', '12 - 3 - 26', '99-45-50', '2000 - 5 - 10'].map(read('de'))).toEqual([92500, 192500, 99300, 8500, -1700, 400, 198500])
    expect(['28 - 12 - 2026', '2026-5-10'].map(read('de'))).toEqual([undefined, undefined])
  })
})

test('rounded up, for what comes in packs: however little is over', () => {
  expect(['12', '12.0001', '12.4', '-12.4', '0'].map((text) => parseAmount(text, 'en', 0, true))).toEqual([12, 13, 13, -12, 0])
})

describe('a small sum', () => {
  test('is worked out exactly', () => {
    expect(['45+44,25', '3*12,50', '3 x 12,50', '(120+30)/2', '100-2*7,5', '10/3', '0,1+0,2', '-5+8', '2*(3+4)*1,5'].map(read('de'))).toEqual([8925, 3750, 3750, 7500, 8500, 333, 30, 300, 2100])
  })
  test('a percentage is of what stands before it: a discount, a tax', () => {
    expect(['2.380-2%', '100+19%', '1200*19%'].map(read('de'))).toEqual([233240, 11900, 22800])
    // One after the other, and a long paste of them holds nobody up.
    expect(['100+10%-10%', '-100+19%'].map(read('de'))).toEqual([9900, -11900])
    const from = performance.now()
    expect(read('de')(`100${'+1%'.repeat(200)}`)).toBe(73160)
    expect(performance.now() - from).toBeLessThan(200)
    // Brackets around it change nothing, and alone it is no amount.
    expect(['100+(10%)', '100-(10%)', '(19%)', '((19%))'].map(read('de'))).toEqual([11000, 9000, undefined, undefined])
  })
  test('that is not finished, or cannot be, is none', () => {
    for (const text of ['45+', '*3', '(1+2', '1+2)', '5/0', '3**2']) expect([text, read('de')(text)]).toEqual([text, undefined])
  })
  test('with brackets around one number is none: a bookkeeper means less than nothing', () => {
    expect(['100+(47.60)', '(47.60)+100', '100+(40+7.60)'].map(read('en'))).toEqual([undefined, undefined, 14760])
  })
  test('is told from a number', () => {
    expect(['45+44,25', '3x12', '2380-2%', '2*(3)'].map(isSum)).toEqual([true, true, true, true])
    expect(['-45', '1.234,50', '120-', '(120)', ''].map(isSum)).toEqual([false, false, false, false, false])
  })
})

test('an amount in another currency is told from one in this', () => {
  expect(['USD 120', '$120', '120 CHF', '120 € / $130', 'ＵＳＤ 120', '＄120', 'U\u200bSD 120'].map((text) => isForeign(text, 'EUR'))).toEqual(Array(7).fill(true))
  expect(['120', '€120', '120 EUR', '3x40', 'ABCD'].map((text) => isForeign(text, 'EUR'))).toEqual([false, false, false, false, false])
  expect([isForeign('$120', 'CAD'), isForeign('￥120', 'JPY'), isForeign('120 €', 'CHF')]).toEqual([false, false, true])
})

test('an amount written out, with the decimals of its currency', () => {
  expect([formatAmount(123450, 'de'), formatAmount(123450, 'en'), formatAmount(123450, 'de', 2, true), formatAmount(-5, 'en'), formatAmount(1234, 'ja', 0), formatAmount(250, 'en', 2, false, 0), formatAmount(123450, 'ar-EG')]).toEqual(['1.234,50', '1,234.50', '1234,50', '-0.05', '1,234', '2.5', '1,234.50'])
  // The largest that is read keeps its last cent.
  expect(formatAmount(Number.MAX_SAFE_INTEGER, 'en')).toBe('90,071,992,547,409.91')
  expect(['EUR', 'JPY', 'KWD'].map(currencyDigits)).toEqual([2, 0, 3])
})

test('what is written out is read back as the same', () => {
  for (const locale of ['de', 'en', 'fr', 'de-CH', 'en-IN', 'ja', 'sv', 'ar-EG', 'fa']) for (const units of [0, 5, -5, 99, 100000, 123456789, -98765432101, Number.MAX_SAFE_INTEGER]) {
    expect([locale, parseAmount(formatAmount(units, locale), locale)]).toEqual([locale, units])
    expect([locale, parseAmount(formatAmount(units, locale, 2, true), locale)]).toEqual([locale, units])
  }
})
