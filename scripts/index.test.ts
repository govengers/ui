import { describe, expect, test } from 'bun:test'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { crossProblems, groups, readCards, type Card } from './cards'
import { indexBudget, place, render } from './index'
import { notHere, stillMissing } from './not-here'

const repository = join(import.meta.dir, '..')

/** A collection of one or more cards in a directory of its own. */
function collection(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'ui-index-'))
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text)
  }
  return root
}

function card(front: string[], alternatives = '- Many actions: [Menu](../Menu/Menu.md).'): string {
  return ['---', ...front, '---', '', '# Title', '', 'The one button.', 'Two lines.', '', '## When to use it', '', '- A press.', '', '## Use something else when', '', alternatives, '', '## Load', '', '| Read | Why |', ''].join('\n')
}

const button = ['name: Button', 'tier: primitive', 'group: Actions', 'line: Button in four variants', 'intent: [button, submit, call to action]', 'uses: [Menu]', 'livewire: false', 'status: ready']
const menu = ['name: Menu', 'tier: primitive', 'group: Actions', 'line: List of actions behind one button', 'intent: [dropdown]', 'uses: []', 'livewire: true', 'status: ready']

describe('cards', () => {
  test('front matter, summary and the .vue beside it', () => {
    const cards = readCards(collection({ 'ui/Button/Button.md': card(button), 'ui/Button/Button.vue': '<template><button /></template>', 'ui/Menu/Menu.md': card(menu) }))
    expect(cards.map(({ name }) => name)).toEqual(['Button', 'Menu'])
    expect(cards[0]).toMatchObject({ group: 'Actions', line: 'Button in four variants', intent: ['button', 'submit', 'call to action'], uses: ['Menu'], component: 'ui/Button/Button.vue', summary: 'The one button. Two lines.' })
  })

  test('a line in quotes is read without them', () => {
    const [found] = readCards(collection({ 'ui/Menu/Menu.md': card(menu.map(field => (field.startsWith('line:') ? 'line: "A menu: its actions"' : field))) }))
    expect(found!.line).toBe('A menu: its actions')
  })

  test('one error names every card that lacks something', () => {
    const root = collection({
      'ui/A/A.md': card(['name: A', 'tier: widget', 'line: Fine']),
      'ui/B/B.md': card(['name: B', 'tier: primitive', 'group: Buttons', `line: ${'x'.repeat(111)}`]),
      'ui/C/C.md': card(['name: C', 'tier: primitive', 'group: Lists', 'line: The table (D32)']),
      'ui/D/D.md': card(['name: D', 'tier: primitive', 'group: Lists']),
    })
    const message = (() => { try { readCards(root); return '' } catch (error) { return (error as Error).message } })()
    expect(message).toContain('ui/A/A.md: tier must be one of')
    expect(message).toContain('ui/B/B.md: group must be one of')
    expect(message).toContain('ui/B/B.md: line has 111 characters, at most 110')
    expect(message).toContain('ui/C/C.md: line names a decision')
    expect(message).toContain('ui/D/D.md: line missing')
  })

  test('two headings of one name are refused, one in a code fence is none', () => {
    const of = (body: string) => () => readCards(collection({ 'patterns/forms.md': `---\nname: Forms\ntier: pattern\nline: How forms go\n---\n\n# Forms\n\n${body}\n` }))
    expect(of('## Gotchas\n\nOne.\n\n## Gotchas\n\nTwo.')).toThrow('patterns/forms.md: "## Gotchas" stands there twice')
    expect(of('## Gotchas\n\n```md\n## Gotchas\n```')).not.toThrow()
  })

  test('a pattern needs a line and is in Patterns by its tier', () => {
    const root = collection({ 'patterns/forms.md': '---\nname: Forms\ntier: pattern\nline: How forms go\n---\n\n# Forms\n\nText.\n' })
    expect(readCards(root)[0]!.group).toBe('Patterns')
  })

  test('an alternative names a piece that exists', () => {
    const root = collection({ 'ui/Button/Button.md': card(button, '- Something else: a plain link.\n- Gone: [Old](../Old/Old.md).') })
    expect(crossProblems(root, readCards(root))).toEqual([
      'ui/Button/Button.md: uses Menu, which has no card',
      'ui/Button/Button.md: "Use something else when" names no piece: Something else: a plain link.',
      'ui/Button/Button.md: links ../Old/Old.md, which is no card',
    ])
  })
})

describe('INDEX.md', () => {
  const cards = readCards(repository)

  test('one line per piece: folder, what it is, the words the line does not say', () => {
    const text = render(readCards(collection({ 'ui/Button/Button.md': card(button), 'ui/Menu/Menu.md': card(menu) })))
    expect(text).toContain('## Actions\n- ui/Button: Button in four variants (submit, call to action)\n- ui/Menu*: List of actions behind one button (dropdown)\n')
  })

  test('names every piece once, under its group', () => {
    const text = render(cards)
    for (const card of cards) expect(text.split('\n').filter(line => line.startsWith(`- ${place(card)}:`) || line.startsWith(`- ${place(card)}*:`))).toHaveLength(1)
    expect([...text.matchAll(/^## (.+)$/gm)].map(match => match[1]!)).toEqual(groups.filter(group => cards.some(card => card.group === group)))
  })

  test('is one read: 20 KB, also with 175 pieces, of which a new one still has a few words', () => {
    expect(Buffer.byteLength(render(cards, stillMissing(cards)))).toBeLessThanOrEqual(indexBudget)
    const more = Array.from({ length: Math.max(1, 175 - cards.length) }, (_, index): Card => ({ ...cards[0]!, name: `NewPiece${index}`, tier: 'block', path: `ui/blocks/NewPiece${index}/NewPiece${index}.md`, line: 'A piece of its own whose line has the eighty characters that most lines will have', intent: ['first word', 'second word', 'third word'] }))
    const text = render([...cards, ...more], stillMissing(cards))
    expect(Buffer.byteLength(text)).toBeLessThanOrEqual(indexBudget)
    expect(text.split('\n').find(line => line.startsWith('- ui/blocks/NewPiece0:'))).toContain('(first word')
  })

  test('drops the search words before it breaks the budget', () => {
    const many = Array.from({ length: 190 }, (_, index): Card => ({ ...cards[0]!, name: `N${index}`, path: `ui/N${index}/N${index}.md`, line: 'x'.repeat(80), intent: ['a rather long search phrase'] }))
    expect(render(many)).not.toContain('a rather long search phrase')
  })
})

describe('not here, use this', () => {
  const cards = readCards(repository)

  test('an entry goes once a card has one of its words', () => {
    const entry = { words: ['carousel', 'slideshow'], use: '`Card`s in a grid' }
    expect(stillMissing(cards, [entry])).toEqual([entry])
    expect(stillMissing([{ ...cards[0]!, name: 'Slideshow' }], [entry])).toEqual([])
    expect(stillMissing([{ ...cards[0]!, intent: ['carousel'] }], [entry])).toEqual([])
  })

  test('what it offers exists: pieces, tokens', () => {
    const names = new Set(cards.map(card => card.name))
    const tokens = readFileSync(join(repository, 'ui/tokens.css'), 'utf8')
    for (const { use } of notHere) {
      for (const [, name] of use.matchAll(/`([A-Z][a-zA-Z]+)`/g)) expect(names.has(name!)).toBe(true)
      for (const [token] of use.matchAll(/--ui-[a-z0-9-]*[a-z0-9]/g)) expect(tokens).toContain(`${token}:`)
    }
  })
})
