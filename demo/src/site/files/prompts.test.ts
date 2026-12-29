import { describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import { readCards, readContract } from '../../../../scripts/cards'
import { looks } from '../../looks'
import { samples } from '../../samples'
import { addressOf, applicationPrompt, home, lookPrompt, piecePrompt, startPrompt } from './prompts'

const root = join(import.meta.dir, '..', '..', '..', '..')
const cards = readCards(root)

describe('prompts', () => {
  test('the address of a card is its folder, of a module or a pattern its file', () => {
    expect(addressOf({ path: 'ui/Button/Button.md' })).toBe('ui/Button')
    expect(addressOf({ path: 'ui/blocks/Board/Board.md' })).toBe('ui/blocks/Board')
    expect(addressOf({ path: 'ui/format.md' })).toBe('ui/format')
    expect(addressOf({ path: 'patterns/building-a-form.md' })).toBe('patterns/building-a-form')
    expect(new Set(cards.map(addressOf)).size).toBe(cards.length)
  })

  test('a piece names what comes along, a big page only how many', () => {
    const contract = (name: string) => readContract(root, cards.find(card => card.name === name)!, cards)
    const copy = piecePrompt(contract('CopyButton'))
    expect(copy).toContain(`${home}ui/CopyButton.md`)
    expect(copy).toContain('node copy.mjs CopyButton`')
    expect(copy).toContain('and what it needs (')
    expect(piecePrompt({ name: 'CopyButton', path: 'ui/CopyButton/CopyButton.md' })).toContain('It writes CopyButton and what it needs to src/ui')
    const list = piecePrompt(contract('ListPage'))
    expect(list).toContain('from the recipe "ListPage"')
    expect(list).toMatch(/ListPage and the \d+ pieces it needs to src\/pages and src\/ui/)
  })

  test('short, without a long dash, and with an address that begins at home', () => {
    const texts = [startPrompt(), ...looks.map(look => lookPrompt(look.preset)), ...samples.map(applicationPrompt), ...cards.filter(card => card.tier !== 'pattern').map(card => piecePrompt({ ...card, order: [] }))]
    for (const text of texts) {
      expect(text.length).toBeLessThan(1200)
      expect(text).not.toContain('\u2014')
      expect(text).toContain(home)
    }
  })
})
