import { describe, expect, test } from 'bun:test'
import { ChangelogError, compareVersions, decideWhatsNew, mergedGroups, parseChangelog, parseChangelogs, plainVersion, versionLine } from './releases'

const line24 = `# 2.4 - Saved filters

Filters you can name and share.

## 2.4.1 - 2026-11-10

### Fixes
- The export no longer drops customers
  without a country.

## 2.4.0 - 2026-11-03

### Fixes
- Sorting by name ignores case.

### Features
- Save any filter under a name.
* Share a filter by its link.
`

const line23 = `# 2.3 – Columns

## 2.3.0 - 2026-10-01

### Changes
- The table remembers its columns.
`

describe('parseChangelog', () => {
  test('a minor line with its releases, newest first, groups in order', () => {
    const parsed = parseChangelog('2.4.md', line24)
    expect(parsed.line).toBe('2.4')
    expect(parsed.title).toBe('Saved filters')
    expect(parsed.intro).toBe('Filters you can name and share.')
    expect(parsed.releases.map((release) => release.version)).toEqual(['2.4.1', '2.4.0'])
    expect(parsed.releases[0]?.groups).toEqual([{ group: 'Fixes', items: ['The export no longer drops customers without a country.'] }])
    expect(parsed.releases[1]?.groups.map((group) => group.group)).toEqual(['Features', 'Fixes'])
    expect(parsed.releases[1]?.date).toBe('2026-11-03')
  })

  test('accepts an en or em dash in the headings, CRLF and comments', () => {
    expect(parseChangelog('2.3.md', line23).title).toBe('Columns')
    const em = '# 1.0 \u2014 First\r\n<!-- keep -->\r\n## 1.0.0 \u2014 2026-01-02\r\n### features\r\n- One\r\n'
    expect(parseChangelog('1.0.md', em).releases[0]?.groups[0]).toEqual({ group: 'Features', items: ['One'] })
  })

  test.each([
    ['', 'empty file'],
    ['## 1.0.0 - 2026-01-01', 'expected "# <major>.<minor> - <title>" first'],
    ['# 1.0 - A\n## 1.1.0 - 2026-01-01', '1.1.0 does not belong to the line 1.0'],
    ['# 1.0 - A\n## 1.0.0 - 2026-02-30', '2026-02-30 is not a date'],
    ['# 1.0 - A\n## 1.0.0 - 2026-01-01\n## 1.0.0 - 2026-01-02', '1.0.0 appears twice'],
    ['# 1.0 - A\n## 1.0.0 - 2026-01-01\n### Ideas', 'unknown group "Ideas"'],
    ['# 1.0 - A\n### Fixes', 'a group before the first "## " release'],
    ['# 1.0 - A\n## 1.0.0 - 2026-01-01\n- loose bullet', 'expected a "### <group>" heading'],
    ['# 1.0 - A\n## 1.0.0 2026-01-01', 'expected "## <major>.<minor>.<patch> - YYYY-MM-DD"'],
    ['# 1.0 - A\n# 1.1 - B', 'a second "# " heading'],
  ])('refuses %j with its line', (text, problem) => {
    expect(() => parseChangelog('x.md', text)).toThrow(ChangelogError)
    expect(() => parseChangelog('x.md', text)).toThrow(problem)
  })

  test('refuses a heading and a bullet that are indented: they would be words of the bullet above', () => {
    const file = (between: string): string => `# 2.4 - Notes\n## 2.4.1 - 2026-12-19\n### Fixes\n- One.\n${between}\n### Features\n- Two.\n`
    expect(parseChangelog('2.4.md', file('## 2.4.0 - 2026-12-18')).releases.map(({ version, groups }) => [version, groups.map(({ group }) => group)])).toEqual([['2.4.1', ['Fixes']], ['2.4.0', ['Features']]])
    for (const line of ['  ## 2.4.0 - 2026-12-18', ' ## 2.4.0 - 2026-12-18', '\t### Security', '  - Another.', '#### More']) expect(() => parseChangelog('2.4.md', file(line))).toThrow('2.4.md:5')
    // What only looks a bit like one is text: the number of an issue, a dash inside a sentence.
    expect(parseChangelog('2.4.md', file('  See #12,\n  #13 - and others.')).releases[0]!.groups.find(({ group }) => group === 'Fixes')!.items).toEqual(['One. See #12, #13 - and others.'])
  })
  test('refuses a file named for another line and a comment that never ends; skips a multi-line one', () => {
    expect(() => parseChangelog('changelog/2.5.md', '# 2.4 - T\n## 2.4.0 - 2026-11-03\n### Features\n- a')).toThrow('changelog/2.5.md:1: the file is named for 2.5, the heading says 2.4')
    expect(() => parseChangelog('2.4.md', '# 2.4 - T\n<!--\nnote\n')).toThrow('2.4.md:2: an HTML comment that never ends')
    const commented = parseChangelog('2.4.md', '# 2.4 - T\n<!--\nnote\n-->\n## 2.4.0 - 2026-11-03\n### Features\n- a')
    expect(commented.intro).toBe('')
    expect(commented.releases).toHaveLength(1)
  })
})

describe('parseChangelogs', () => {
  test('newest line first; a broken or duplicate file is left out and named', () => {
    const { lines, errors } = parseChangelogs({ '/changelog/2.3.md': line23, '/changelog/2.4.md': line24, '/changelog/2.10.md': '# 2.10 - Later\n', '/changelog/bad.md': 'nonsense', '/changelog/dup.md': line23 })
    expect(lines.map((line) => line.line)).toEqual(['2.10', '2.4', '2.3'])
    expect(errors).toHaveLength(2)
    expect(errors[0]).toStartWith('/changelog/bad.md:1:')
    expect(errors[1]).toContain('the line 2.3 is in two files')
  })
})

describe('versions', () => {
  test('versionLine', () => {
    expect(versionLine('2.4.1')).toBe('2.4')
    expect(versionLine('v2.4.1-rc.1')).toBe('2.4')
    expect(versionLine('2.04')).toBe('2.4')
    expect(versionLine('development')).toBeUndefined()
    expect(versionLine(null)).toBeUndefined()
  })

  test('plainVersion', () => {
    expect(plainVersion('v2.4.1')).toBe('2.4.1')
    expect(plainVersion('2.4.1-rc.1')).toBe('2.4.1')
    expect(plainVersion('2.4.1+abc')).toBe('2.4.1')
    expect(plainVersion('2.4')).toBeUndefined()
    expect(plainVersion('development')).toBeUndefined()
  })

  test('compareVersions is numeric', () => {
    expect(compareVersions('2.10', '2.9')).toBeGreaterThan(0)
    expect(compareVersions('2.4.0', '2.4')).toBe(0)
    expect(compareVersions('1.9.9', '2.0.0')).toBeLessThan(0)
  })

  test('mergedGroups puts the x.y.0 items first', () => {
    const merged = mergedGroups(parseChangelog('2.4.md', line24))
    expect(merged.find((list) => list.group === 'Fixes')?.items[0]).toBe('Sorting by name ignores case.')
    expect(merged.map((list) => list.group)).toEqual(['Features', 'Fixes'])
  })
})

describe('leads', () => {
  const { releases: [release], ...line } = parseChangelog('2.5.md', `# 2.5 - Routes

## 2.5.0 - 2026-12-01

### Features
- Plan a route for the van. [Open the routes](/routes?day=today)
- See [the map](/map) while you plan.
- A long bullet that goes on in the
  next line. [Read more](https://example.com/routes)
- [Only a link](/x)
`)
  test('the link at the end of a bullet is where it leads, and no part of its words', () => {
    expect(release?.groups[0]).toEqual({
      group: 'Features',
      items: ['Plan a route for the van.', 'See [the map](/map) while you plan.', 'A long bullet that goes on in the next line.', 'Only a link'],
      leads: {
        'Plan a route for the van.': { label: 'Open the routes', to: '/routes?day=today' },
        'A long bullet that goes on in the next line.': { label: 'Read more', to: 'https://example.com/routes' },
        'Only a link': { label: 'Only a link', to: '/x' },
      },
    })
    expect(mergedGroups({ ...line, releases: [release!] })[0]?.leads?.['Plan a route for the van.']?.to).toBe('/routes?day=today')
  })
})

test('bold words with a colon at the start of a bullet say whom it is for, and are no part of its words', () => {
  const line = parseChangelog('2.5.md', `# 2.5 - Routes

## 2.5.0 - 2026-12-01

### Features
- **Drivers:** The route goes on
  without a connection. [Open it](/map)
- **Bold** words in the middle: they stay.
- **Nobody:**
`)
  expect(line.releases[0]?.groups[0]).toEqual({
    group: 'Features',
    items: ['The route goes on without a connection.', '**Bold** words in the middle: they stay.', '**Nobody:**'],
    audiences: { 'The route goes on without a connection.': 'Drivers' },
    leads: { 'The route goes on without a connection.': { label: 'Open it', to: '/map' } },
  })
  expect(mergedGroups(line)[0]?.audiences).toEqual({ 'The route goes on without a connection.': 'Drivers' })
})

describe('the same words twice', () => {
  const two = (first: string, second: string) => parseChangelog('2.5.md', `# 2.5 - Routes\n\n## 2.5.1 - 2026-12-02\n\n### Fixes\n- ${first}\n\n## 2.5.0 - 2026-12-01\n\n### Fixes\n- ${second}\n`)
  test('in two releases are one line in the news of both', () => {
    expect(mergedGroups(two('Small fixes.', 'Small fixes.'))[0]?.items).toEqual(['Small fixes.'])
  })
  test('for others, or with another link, are refused: an item is known by its words', () => {
    expect(() => two('**Drivers:** Export.', '**Office:** Export.')).toThrow('2.5.md:6: "Export." stands there twice')
    expect(() => two('Export. [Go](/a)', 'Export. [Go](/b)')).toThrow('stands there twice')
    expect(() => two('Export.\n- Export.', 'Import.')).toThrow('stands there twice')
    expect(() => two('Export.\n\n### Features\n- Export.', 'Import.')).toThrow('stands there twice')
  })
  test('under two headings of two releases are one line, too', () => {
    const line = parseChangelog('2.5.md', '# 2.5 - Routes\n\n## 2.5.1 - 2026-12-02\n\n### Fixes\n- Export.\n\n## 2.5.0 - 2026-12-01\n\n### Features\n- Export.\n')
    expect(mergedGroups(line).map(({ group, items }) => [group, items])).toEqual([['Features', ['Export.']]])
  })
})

describe('decideWhatsNew', () => {
  const { lines } = parseChangelogs({ a: line23, b: line24 })

  test('first visit is silent and remembers the running line', () => {
    expect(decideWhatsNew(lines, '2.4.1', undefined)).toEqual({ show: undefined, remember: '2.4' })
    expect(decideWhatsNew(lines, '2.4.1', 'garbage')).toEqual({ show: undefined, remember: '2.4' })
  })

  test('a newer minor line with features shows once', () => {
    const decision = decideWhatsNew(lines, '2.4.0', '2.3')
    expect(decision.show?.line).toBe('2.4')
    expect(decision.remember).toBe('2.4')
    expect(decideWhatsNew(lines, '2.4.1', '2.4').show).toBeUndefined()
  })

  test('an older stored full version counts by its line', () => {
    expect(decideWhatsNew(lines, '2.4.1', '2.3.7').show?.line).toBe('2.4')
    expect(decideWhatsNew(lines, '2.4.1', '2.4.0').show).toBeUndefined()
  })

  test('no features, no notes, a rollback or a development build show nothing and store nothing', () => {
    expect(decideWhatsNew(lines, '2.3.0', '2.2')).toEqual({ show: undefined, remember: undefined })
    expect(decideWhatsNew(lines, '2.5.0', '2.4')).toEqual({ show: undefined, remember: undefined })
    expect(decideWhatsNew(lines, '2.3.0', '2.4')).toEqual({ show: undefined, remember: undefined })
    expect(decideWhatsNew(lines, 'development', '2.3')).toEqual({ show: undefined, remember: undefined })
  })
})
