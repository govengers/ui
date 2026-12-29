// What a project has to have for a piece (P1): `just needs SearchTable LoginPage` prints the pieces to
// copy in their order, every file, the npm packages, the `ui.*` texts and the tokens, so nobody
// reads fifteen cards to follow `uses`. The copy-piece workbook starts with it.

import { join } from 'node:path'
import { readCards, readContract, type Card } from './cards'
import { foundation, orderOf } from './contract'

/** The lines for the named pieces, or an error for a name that is no piece. */
export function needs(root: string, names: readonly string[], cards: readonly Card[] = readCards(root)): string[] {
  const pieces = cards.filter(({ tier }) => tier !== 'pattern')
  const wrong = names.filter(name => !pieces.some(piece => piece.name === name))
  if (names.length === 0) throw new Error('name a piece: just needs SearchTable')
  if (wrong.length > 0) throw new Error(`no such piece: ${wrong.map(name => `${name}${meant(name, pieces)}`).join(', ')}`)
  const order = names.reduce<string[]>((seen, name) => orderOf(pieces.find(piece => piece.name === name)!, cards, seen), [])
  const contracts = order.map(name => readContract(root, pieces.find(piece => piece.name === name)!, cards))
  const all = (of: 'packages' | 'tokens'): string[] => [...new Set(contracts.flatMap(contract => contract[of]))].sort()
  const messages = [...new Set(contracts.flatMap(contract => contract.messages.map(({ key }) => key)))].sort()
  const line = (name: string, items: readonly string[]): string => `${name} (${items.length}): ${items.join(' ') || 'none'}`
  return [
    line('pieces, in this order', order),
    `livewire: ${contracts.some(({ livewire }) => livewire) ? `yes, for ${contracts.filter(({ livewire }) => livewire).map(({ name }) => name).join(' ')}` : 'no'}`,
    line('packages', all('packages')),
    line('messages', messages),
    line('tokens', all('tokens')),
    line('there before the first piece', foundation),
    `files (${contracts.flatMap(({ files }) => files).length}):`,
    ...contracts.flatMap(({ files }) => files.map(file => `  ${file}`)),
  ]
}

/** " (Button?)" for `button` or `Buton`. */
function meant(name: string, pieces: readonly Card[]): string {
  const said = name.toLowerCase()
  const near = pieces.filter(piece => piece.name.toLowerCase().includes(said) || said.includes(piece.name.toLowerCase()) || piece.intent.some(word => word.toLowerCase() === said))
  return near.length > 0 ? ` (${near.slice(0, 3).map(piece => piece.name).join(', ')}?)` : ''
}

if (import.meta.main) {
  try { console.log(needs(join(import.meta.dir, '..'), process.argv.slice(2)).join('\n')) }
  catch (error) { console.error((error as Error).message); process.exit(1) }
}
