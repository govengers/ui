// A drawing is believed by its numbers: the scale it names is the one it has, and the measures add up.
import { describe, expect, test } from 'bun:test'
import { casesOf, gapsOf, moved, pages, size } from './plan'

const long = ({ from, to }: { from: number; to: number }): number => to - from

describe('HM-204', () => {
  test('each page is an A3 at the scale in its title block', () => {
    for (const { scale, view } of pages) {
      const by = Number(scale.split(':')[1])
      expect([view.width / by, view.height / by]).toEqual([42, 29.7])
    }
  })

  test('a gallery stands whole on its page, and its measures go from wall to wall', () => {
    for (const { view, gallery } of pages.slice(1)) {
      expect(gallery!.from).toBeGreaterThan(view.x)
      expect(gallery!.to).toBeLessThan(view.x + view.width)
      const gaps = gapsOf('D', gallery!.from, gallery!.to)
      expect(gaps.reduce((sum, gap) => sum + long(gap), 0) + (gaps.length - 1) * size).toBe(long(gallery!))
    }
  })

  test('revision D moves showcase 7 by 120 mm and nothing else', () => {
    const { from, to } = pages[2]!.gallery!
    const [before, after] = [gapsOf('C', from, to).map(long), gapsOf('D', from, to).map(long)]
    expect(after.map((gap, index) => gap - before[index]!).filter((difference) => difference !== 0)).toEqual([moved, -moved])
    expect(casesOf('D').map(({ number }) => number)).toEqual(Array.from({ length: 14 }, (_, index) => index + 1))
  })
})
