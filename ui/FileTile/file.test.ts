import { describe, expect, test } from 'bun:test'
import { effectScope, nextTick, shallowRef } from 'vue'
import { accepts, extensionOf, kindOf, splitName, typeNames, usePictures } from './file'

test('the kind comes from the name, from the type only where the name says nothing', () => {
  expect([kindOf('Lease.PDF'), kindOf('plan.dwg'), kindOf('README'), kindOf('.env')]).toEqual(['document', 'other', 'other', 'other'])
  expect([kindOf('prices.xlsx', 'application/octet-stream'), kindOf('blob', 'image/png'), kindOf('blob', 'application/zip')]).toEqual(['sheet', 'image', 'archive'])
  expect([extensionOf('a.tar.gz'), extensionOf('.gitignore'), extensionOf('no dot')]).toEqual(['gz', '', ''])
})

test('a long name is cut between two words, so that no date or number becomes another one', () => {
  expect(splitName('report.pdf')).toEqual(['report.pdf', ''])
  expect(splitName('Measurements all windows, 2027-03-03.xlsx')).toEqual(['Measurements all windows, ', '2027-03-03.xlsx'])
  expect(splitName('Offer 2214 box windows.pdf')).toEqual(['Offer 2214 box ', 'windows.pdf'])
  // Short enough for a row, and too long for a tile: its extension stays there, too.
  expect(splitName('profile-1905-rev-C.dwg')).toEqual(['profile-1905-', 'rev-C.dwg'])
  expect(splitName('minutes_site_meeting_2027-03-03.docx')).toEqual(['minutes_site_meeting_', '2027-03-03.docx'])
  expect(splitName('sill-second-floor-left.jpg')).toEqual(['sill-second-floor-', 'left.jpg'])
  expect(splitName('quarterly-report-2027-03-03.pdf')).toEqual(['quarterly-report-', '2027-03-03.pdf'])
  expect(splitName('a'.repeat(90) + '.pdf')).toEqual(['a'.repeat(82), 'a'.repeat(8) + '.pdf'])
})

test('types in words: families by their name, each once', () => {
  expect(typeNames(['application/pdf', 'image/jpeg', '.dwg', 'text/csv'])).toEqual(['PDF', 'JPG', 'DWG', 'CSV'])
  expect(typeNames(['image/*', '.jpg', 'image/jpeg'], { image: 'pictures' })).toEqual(['pictures', 'JPG'])
})

describe('accepts, by the rule of the browser', () => {
  const file = (name: string, type: string) => ({ name, type })
  test('type, family, extension, everything', () => {
    expect(accepts(file('a.pdf', 'application/pdf'), ['application/pdf'])).toBe(true)
    expect(accepts(file('a.heic', 'image/heic'), ['image/*'])).toBe(true)
    expect(accepts(file('a.dwg', ''), ['.dwg'])).toBe(true)
    expect(accepts(file('a.exe', 'application/x-msdownload'), ['application/pdf', 'image/*'])).toBe(false)
    expect(accepts(file('a.exe', 'application/x-msdownload'), [])).toBe(true)
  })
  test('a file the system knows no type for is judged by its name', () => {
    expect(accepts(file('list.csv', ''), ['text/csv'])).toBe(true)
    expect(accepts(file('photo.jpeg', ''), ['image/jpeg'])).toBe(true)
    expect(accepts(file('photo.avif', ''), ['image/*'])).toBe(true)
    expect(accepts(file('README', ''), ['text/csv'])).toBe(false)
  })
})

test('usePictures lets an address go with its file, and keeps it for a key that is still shown', async () => {
  const [make, let_] = [URL.createObjectURL, URL.revokeObjectURL]
  const alive = new Set<string>()
  URL.createObjectURL = (() => { const url = `blob:${alive.size}-${Math.random()}`; alive.add(url); return url }) as typeof make
  URL.revokeObjectURL = (url) => void alive.delete(url)
  const scope = effectScope()
  try {
    const photo = (name: string): [string, File] => [name, new File(['x'], name, { type: 'image/png' })]
    const [files, shown] = [shallowRef([photo('a'), photo('b')]), shallowRef(['a', 'b'])]
    const pictureOf = scope.run(() => usePictures(() => files.value, () => shown.value))!
    expect(alive.size).toBe(2)
    files.value = [] // both have gone up
    await nextTick()
    expect(pictureOf('a')).toBeDefined()
    shown.value = ['b'] // the first one was taken off the list
    await nextTick()
    expect([pictureOf('a'), alive.size]).toEqual([undefined, 1])
    scope.stop()
    expect(alive.size).toBe(0)
  } finally {
    scope.stop()
    ;[URL.createObjectURL, URL.revokeObjectURL] = [make, let_]
  }
})
