// Generates INDEX.md, the finder an agent reads after AGENTS.md (D10): one read for the whole
// collection, grouped as the site is, one line per piece with its folder, what it is and the words
// people say for it. The size is a promise (20 KB): the words give way first, and when the lines
// alone do not fit, `just index` fails. `--check` fails when the file is not what the cards say.

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { crossProblems, groups, readCards, type Card } from './cards'
import { notHere, stillMissing, type Missing } from './not-here'

const root = join(import.meta.dir, '..')
const target = join(root, 'INDEX.md')

/** One read for an agent, in bytes. */
export const indexBudget = 20 * 1024
/** Room for the search words of one piece, in characters: the widest that keeps the page in its budget. */
const rooms = [72, 60, 48, 36, 28, 20, 12, 10, 0]

/** Where the piece is: its folder, a single file for a module (a script, or a stylesheet) or a pattern. */
export function place(card: Card): string {
  const folder = card.path.replace(/\/[^/]+$/, '')
  if (folder.endsWith(`/${card.name}`)) return folder
  if (card.tier === 'pattern') return card.path
  const module = card.path.replace(/\.md$/, '')
  return existsSync(join(root, `${module}.css`)) ? `${module}.css` : `${module}.ts`
}

/** The card's first intents that its folder and line do not already say, as many as fit. */
function searchWords(card: Card, room: number): string {
  let said = `${place(card)} ${card.line}`.toLowerCase()
  const picked: string[] = []
  for (const intent of card.intent) {
    if (said.includes(intent.toLowerCase()) || [...picked, intent].join(', ').length > room) continue
    picked.push(intent)
    said += ` ${intent.toLowerCase()}`
  }
  return picked.join(', ')
}

function row(card: Card, room: number): string {
  const words = searchWords(card, room)
  const live = card.livewire && card.tier !== 'pattern' ? '*' : ''
  return `- ${place(card)}${live}: ${card.line}${words ? ` (${words})` : ''}${card.status === 'draft' ? ' [draft]' : ''}`
}

function page(cards: readonly Card[], missing: readonly Missing[], room: number): string {
  const lines = [
    '# INDEX',
    '',
    'Generated from the cards by `just index`, do not edit. A line gives the folder, what the piece is and, in',
    'brackets, other words for it. The card `<Name>.md` in the folder is the contract (`ui/Button/Button.md`, for',
    '`ui/format.ts` it is `ui/format.md`): read it before the code. `*` works over livewire (`just needs <Name>` asks its','pieces, too). No match here:',
    '`grep -ril "<word>" ui pages patterns --include="*.md"`, then the last list.',
  ]
  for (const group of groups) {
    const rows = cards.filter(card => card.group === group)
    if (rows.length > 0) lines.push('', `## ${group}`, ...rows.map(card => row(card, room)))
  }
  if (missing.length > 0) lines.push('', '## Not here, use this', ...missing.map(({ words, use }) => `- ${words.join(', ')}: ${use}`))
  return `${lines.join('\n')}\n`
}

export function render(cards: readonly Card[], missing: readonly Missing[] = []): string {
  const pages = rooms.map(room => page(cards, missing, room))
  return pages.find(text => Buffer.byteLength(text) <= indexBudget) ?? pages.at(-1)!
}

if (import.meta.main) {
  const fail = (message: string): never => { console.error(message); process.exit(1) }
  let cards: Card[] = []
  try { cards = readCards(root) } catch (error) { fail((error as Error).message) }
  const problems = crossProblems(root, cards)
  if (problems.length > 0) fail(problems.join('\n'))
  const missing = stillMissing(cards)
  for (const { words } of notHere.filter(entry => !missing.includes(entry))) console.log(`scripts/not-here.ts: "${words[0]}" has a piece now, the entry can go`)
  const text = render(cards, missing)
  const size = Buffer.byteLength(text)
  if (size > indexBudget) fail(`INDEX.md would have ${size} bytes, at most ${indexBudget}: shorten the longest line: in the cards\n${cards.map(card => row(card, 0)).sort((a, b) => b.length - a.length).slice(0, 8).join('\n')}`)
  if (process.argv.includes('--check')) {
    const current = (() => { try { return readFileSync(target, 'utf8') } catch { return '' } })()
    if (current !== text) fail('INDEX.md is stale: run `just index` and commit the result')
    console.log(`INDEX.md is current: ${cards.length} entries, ${size} bytes`)
  } else {
    writeFileSync(target, text)
    console.log(`wrote INDEX.md: ${cards.length} entries, ${size} bytes`)
  }
}
