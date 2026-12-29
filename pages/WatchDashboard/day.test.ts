// The line of time under the strip: 24 hours that end now, its full hours, and the nights on it.
import { describe, expect, test } from 'bun:test'
import { bunchesOf, day, hoursOf, nightsOf, placeOf } from './day'

const at = (text: string) => new Date(text).getTime()

describe('24 hours that end now', () => {
  test('now is the end, this time yesterday the beginning', () => {
    const now = at('2027-01-14T09:40')
    expect([placeOf(now, now), placeOf(now - day, now), placeOf(now - day / 4, now)]).toEqual([100, 0, 75])
    expect(placeOf(now - day - 1, now)).toBeLessThan(0)
  })

  test('every third full hour, the new date among them, none that would touch the ends', () => {
    const hours = hoursOf(at('2027-01-14T09:40'))
    expect(hours.map((hour) => hour.at.getHours())).toEqual([12, 15, 18, 21, 0, 3, 6])
    expect(hours.filter((hour) => hour.midnight).map((hour) => hour.at.getDate())).toEqual([14])
    expect(hours.filter((hour) => !hour.minor).map((hour) => hour.at.getHours())).toEqual([12, 18, 0])
    expect(hours.every(({ place }) => place > 1 && place < 93)).toBe(true)
  })

  test('the night lies between closing and opening, cut at the ends of the line', () => {
    const share = (text: string, now: number) => placeOf(at(text), now)
    const morning = at('2027-01-14T09:40')
    expect(nightsOf(morning, [8, 18])).toEqual([{ start: share('2027-01-13T18:00', morning), end: share('2027-01-14T08:00', morning) }])
    const late = at('2027-01-14T22:00')
    expect(nightsOf(late, [8, 18])).toEqual([{ start: 0, end: share('2027-01-14T08:00', late) }, { start: share('2027-01-14T18:00', late), end: 100 }])
  })

  test('marks too close to tell apart are one, however long their row is, and the others stay alone', () => {
    const places = (gap: number) => bunchesOf([40, 10, 12, 13.5, 41].map((place) => ({ place })), gap).map((bunch) => bunch.map(({ place }) => place))
    expect(places(2.5)).toEqual([[10, 12, 13.5], [40, 41]])
    expect(places(0)).toEqual([[10], [12], [13.5], [40], [41]])
  })
})
