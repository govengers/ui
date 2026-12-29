// The changelog's index: addresses that hold in every language, nothing ahead of the running build, and
// what a search and an audience leave of it.
import { describe, expect, test } from 'bun:test'
import { parseChangelogs } from '../../ui/releases'
import { audienceKey, audienceOf, audiencesOf, changesOf, found, noted } from './entries'

const { lines } = parseChangelogs({
  a: `# 2.4 - Saved filters

Filters and columns that stay.

## 2.4.1 - 2026-11-10

### Fixes
- The export keeps every customer.

### Security
- **Administrators:** Sessions end after 12 hours. [Change it](/settings)

## 2.4.0 - 2026-11-03

### Features
- Save a filter of the café list.
- **Accounting:** Pick the columns.
`,
  b: `# 2.3 - Background jobs

Nobody waits for a long one any more.

## 2.3.0 - 2026-10-06

### Features
- Exports run in the background.
`,
})
const texts = (some: ReturnType<typeof noted>): string[] => changesOf(some).map(({ text }) => text)

describe('noted', () => {
  test('security stands first, and the addresses do not follow the order on the page', () => {
    const [{ releases: [release] }] = noted(lines) as [ReturnType<typeof noted>[number]]
    expect(release!.groups.map(({ group }) => group)).toEqual(['Security', 'Fixes'])
    expect(release!.groups.map(({ changes }) => changes.map(({ id, audience, lead }) => [id, audience, lead?.to]))).toEqual([[['v2-4-1-2', 'Administrators', '/settings']], [['v2-4-1-1', undefined, undefined]]])
  })

  test('what was written ahead of the running build is not there; a development build sees all of it', () => {
    const versions = (running?: string): string[] => noted(lines, running).flatMap(({ releases }) => releases.map(({ version }) => version))
    expect(versions('v2.4.0-rc.1')).toEqual(['2.4.0', '2.3.0'])
    expect(versions('2.3.4')).toEqual(['2.3.0'])
    expect(versions('development')).toEqual(['2.4.1', '2.4.0', '2.3.0'])
    expect(versions()).toHaveLength(3)
  })
})

describe('found', () => {
  const all = noted(lines)
  test('every word, anywhere in the change, its audience, its link, its version, the name of its line or what is said under it', () => {
    expect(texts(found(all, 'cafe filter'))).toEqual(['Save a filter of the café list.'])
    expect(texts(found(all, 'administrators'))).toEqual(['Sessions end after 12 hours.'])
    expect(texts(found(all, 'background export'))).toEqual(['Exports run in the background.'])
    expect(texts(found(all, 'nobody waits'))).toEqual(['Exports run in the background.'])
    // Said of the whole line, and in a change of it: the change is what was looked for.
    expect(texts(found(all, 'columns'))).toEqual(['Pick the columns.'])
    expect(texts(found(all, '2.4.0'))).toEqual(['Save a filter of the café list.', 'Pick the columns.'])
    expect(found(all, 'zebra')).toEqual([])
    // The heading over it is a word on the page like the others, in the language of the page.
    expect(texts(found(all, 'sicherheit', undefined, (group) => (group === 'Security' ? 'Sicherheit' : group)))).toEqual(['Sessions end after 12 hours.'])
    expect(found(all, '  ')).toEqual(all)
  })

  test('an audience leaves only what names it', () => {
    expect(audiencesOf(all)).toEqual(['Accounting', 'Administrators'])
    expect(texts(found(all, '', 'Accounting'))).toEqual(['Pick the columns.'])
    expect(found(all, 'sessions', 'Accounting')).toEqual([])
  })

  test('the same people have another name in another language: in an address stands a change that is for them', () => {
    const german = all.map((line) => ({ ...line, releases: line.releases.map((release) => ({ ...release, groups: release.groups.map(({ group, changes }) => ({ group, changes: changes.map((change) => ({ ...change, audience: change.audience === 'Accounting' ? 'Buchhaltung' : change.audience })) })) })) }))
    const key = audienceKey(all, 'Accounting')
    expect([key, audienceKey(german, 'Buchhaltung')]).toEqual([expect.stringMatching(/^v[\d-]+$/), key])
    expect([audienceOf(all, key), audienceOf(german, key), audienceOf(all, 'Accounting'), audienceOf(german, 'Accounting'), audienceOf(all, undefined)]).toEqual(['Accounting', 'Buchhaltung', 'Accounting', undefined, undefined])
  })
})
