import { expect, test } from 'bun:test'
import { pageOf, placesOf } from './pages'

test('up to seven pages all stand there', () => {
  expect(placesOf(1, 1)).toEqual([1])
  expect(placesOf(3, 7)).toEqual([1, 2, 3, 4, 5, 6, 7])
})

test('from eight on there are seven places on every page, with the first, the last, and the current one with its neighbours', () => {
  expect([placesOf(1, 52), placesOf(4, 52), placesOf(5, 52), placesOf(48, 52), placesOf(49, 52), placesOf(52, 52)]).toEqual([
    [1, 2, 3, 4, 5, 'after', 52],
    [1, 2, 3, 4, 5, 'after', 52],
    [1, 'before', 4, 5, 6, 'after', 52],
    [1, 'before', 47, 48, 49, 'after', 52],
    [1, 'before', 48, 49, 50, 51, 52],
    [1, 'before', 48, 49, 50, 51, 52],
  ])
  for (let pages = 8; pages < 40; pages++) {
    for (let page = 1; page <= pages; page++) {
      const places = placesOf(page, pages)
      expect(places).toHaveLength(7)
      expect(places).toContain(page)
      // A gap never stands for one page alone.
      const numbers = places.map((place, at) => (typeof place === 'number' ? place : ((places[at - 1] as number) + (places[at + 1] as number)) / 2))
      places.forEach((place, at) => { if (typeof place !== 'number') expect((places[at + 1] as number) - (places[at - 1] as number)).toBeGreaterThan(2) })
      expect(numbers).toEqual([...numbers].sort((a, b) => a - b))
    }
  }
})

test('without a last page there is none to press', () => {
  expect([placesOf(2, Infinity), placesOf(41, Infinity)]).toEqual([[1, 2, 3, 4, 5, 'after'], [1, 'before', 40, 41, 42, 'after']])
})

test('a page is typed as one reads it, with the signs of any language between the thousands', () => {
  expect(['1000', ' 12 ', '1.000', '1,000', '1 000', '1\u202f000', '1’000', '1.284.000'].map((typed) => pageOf(typed, 'en'))).toEqual([1000, 12, 1000, 1000, 1000, 1000, 1000, 1284000])
  for (const wrong of ['', '1e3', '0x10', '1.5', '10.00', '-3', 'twelve']) expect(pageOf(wrong, 'en')).toBeNaN()
  // As the language draws it: lakhs, and digits of its own.
  expect([pageOf('1,23,456', 'en-IN'), pageOf('١٬٢٨٤', 'ar-EG'), pageOf('١٢', 'ar-EG'), pageOf('12', 'ar-EG')]).toEqual([123456, 1284, 12, 12])
})
