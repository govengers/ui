// The search of the site: a piece by its name or by any of the words people say for it, from one
// letter on; what is not in the collection, with what to take instead; the looks, the applications,
// the pages. Everything is local, an answer takes less than a frame.
import type { Elsewhere, Piece } from '../catalog-types'

export interface Hit<Thing> {
  thing: Thing
  score: number
  /** The word it was found by, when its name does not say it. */
  by?: string | undefined
}

/** "CommandPalette" and "side-panel" to words in small letters. */
const plain = (text: string): string => text.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[-_/.]+/g, ' ').toLowerCase().trim().replace(/\s+/g, ' ')
/** "drop downs" and "dropdown" are the same wish: compared without spaces and without the s of a plural. */
const bare = (text: string): string => plain(text).split(' ').map((word) => (word.length > 3 ? word.replace(/s$/, '') : word)).join('')

/** How well a name or a word answers: all of it, its beginning, the beginning of one of its words, somewhere inside. */
function fit(said: string, wish: string): number {
  const [a, b] = [bare(said), bare(wish)]
  if (a === b) return 1
  if (a.startsWith(b)) return 0.8
  if (plain(said).split(' ').some((word) => word.startsWith(plain(wish)))) return 0.6
  // A few letters inside a word or across the gap of two are chance: "date" is not in "update", "erp" not in "rows per page".
  return b.length > 4 && a.includes(b) ? 0.3 : 0
}

interface Said { name: string; words: readonly string[]; line: string }

function score(of: Said, wish: string): { score: number; by?: string | undefined } {
  const name = fit(of.name, wish) * 100
  const best = of.words.map((word, index) => ({ word, score: fit(word, wish) * 70 - index * 0.2 })).filter((each) => each.score > 0).sort((a, b) => b.score - a.score)[0]
  if (name > 0 && name >= (best?.score ?? 0)) return { score: name }
  if (best) return { score: best.score, by: best.word }
  if (bare(wish).length > 2 && plain(of.line).split(/[^a-z0-9]+/).some((word) => word.startsWith(plain(wish)))) return { score: 12 }
  // Several words: each has to say something about it.
  const parts = plain(wish).split(' ')
  if (parts.length < 2) return { score: 0 }
  const each = parts.map((part) => score(of, part))
  if (each.some((part) => part.score === 0)) return { score: 0 }
  return { score: each.reduce((sum, part) => sum + part.score, 0) / each.length / 2, by: each.map((part) => part.by).find(Boolean) }
}

export function find<Thing>(things: readonly Thing[], say: (thing: Thing) => Said, wish: string, limit: number): Hit<Thing>[] {
  if (plain(wish) === '') return []
  return things.map((thing) => ({ thing, ...score(say(thing), wish) }))
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
}

/** A module is code that pieces share: whoever types "date" or "modal" wants what can be seen first. Its whole name still finds it among the first. */
export const findPieces = <P extends Pick<Piece, 'name' | 'intent' | 'line' | 'group'>>(pieces: readonly P[], wish: string, limit = 7): Hit<P>[] =>
  find(pieces, (piece) => ({ name: piece.name, words: piece.intent, line: piece.line }), wish, pieces.length)
    .map((hit) => (hit.thing.group === 'Modules' ? { ...hit, score: hit.score * (plain(hit.thing.name) === plain(wish) ? 0.65 : 0.5) } : hit))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)

/** For words that fit no piece together ("invoice list"): what fits most of them, one by one, as `copy.mjs list` answers. */
export function findPartly<P extends Pick<Piece, 'name' | 'intent' | 'line' | 'group'>>(pieces: readonly P[], wish: string, limit: number): P[] {
  const words = plain(wish).split(' ').filter((word) => word.length > 2)
  if (words.length < 2) return []
  const sum = new Map<P, number>()
  // Above 100, so that two words that fit a little count more than one that fits well.
  for (const word of words) for (const { thing, score } of findPieces(pieces, word, pieces.length)) sum.set(thing, (sum.get(thing) ?? 0) + 100 + score)
  return [...sum].sort(([, a], [, b]) => b - a).slice(0, limit).map(([piece]) => piece)
}

/** "Side panel", "side-panel" and "SidePanel" are one name. */
export const isCalled = (name: string, wish: string): boolean => fit(name, wish) === 1

/** What the collection does not have under this name: only a word somebody really typed, not a letter of it. */
export function findElsewhere(all: readonly Elsewhere[], wish: string): Hit<Elsewhere>[] {
  if (bare(wish).length < 3) return []
  return all.flatMap((thing) => {
    // Its beginning or more: "table" is no wish for a pricing table.
    const by = thing.words.find((word) => fit(word, wish) >= 0.8 || fit(wish, word) >= 0.6)
    return by === undefined ? [] : [{ thing, score: fit(by, wish) * 100, by }]
  }).sort((a, b) => b.score - a.score).slice(0, 2)
}

/** A row of the search dialog: the page it leads to, its name, and what tells it from the others. */
interface Row { id: string; label: string; hint: string }

/**
 * What to take for something that is not here, one row for each piece the advice names, so every row
 * leads somewhere: to the piece, to the tokens where the advice is one of them, else to the gallery.
 */
export function insteadOf(all: readonly Elsewhere[], pieces: readonly Piece[], wish: string): Row[] {
  if (pieces.some(({ name }) => bare(name) === bare(wish))) return []
  return findElsewhere(all, wish).flatMap(({ thing, by }) => {
    const named = thing.pieces.flatMap((name) => pieces.filter((piece) => piece.name === name))
    if (named.length > 0) return named.map((piece) => ({ id: piece.to, label: piece.name, hint: `For ${by}: ${thing.use}` }))
    const why = /^none, (.*)$/.exec(thing.use)?.[1]
    const tokens = thing.use.includes('--ui-')
    // The row says where it leads, not what is missing: Enter opens it.
    return [{ id: tokens ? '/foundations' : '/components', label: tokens ? 'Foundations' : 'All components', hint: why ? `No ${by}: ${why}` : `For ${by}: ${thing.use}` }]
  })
}

/** Changes from one word to another: a letter more, less or other. */
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i]
    for (let j = 1; j <= b.length; j += 1) next[j] = Math.min(next[j - 1]! + 1, row[j]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1))
    row = next
  }
  return row[b.length]!
}

/** The page of the site a mistyped address may have meant: "componets", "agent", "app". */
export const nearestPlace = <Place extends { to: string }>(word: string, places: readonly Place[]): Place | undefined =>
  places.map((place) => ({ place, off: distance(bare(word), bare(place.to)) })).filter(({ off }) => bare(word).length > 2 && off <= 1).sort((a, b) => a.off - b.off)[0]?.place

/** The pieces a mistyped or old name may have meant: "Buton", "DatePicker". */
export function nearest(word: string, pieces: readonly Piece[], limit: number): Piece[] {
  if (bare(word).length < 2) return []
  const typed = pieces.map((piece) => ({ piece, off: distance(bare(word), bare(piece.name)) })).filter(({ piece, off }) => off <= Math.max(1, Math.floor(bare(piece.name).length / 3))).sort((a, b) => a.off - b.off)
  // A slip of the finger first. Then who is called that by others: a DatePicker is a DateField, not
  // the RangePicker that is spelled alike. Then what is spelled alike. A word somewhere in a sentence is no answer.
  const said = findPieces(pieces, word, pieces.length)
  const by = (from: { piece: Piece; off: number }[]): Piece[] => from.map(({ piece }) => piece)
  return [...new Set([...by(typed.filter(({ off }) => off <= 1)), ...said.filter(({ score }) => score >= 50).map(({ thing }) => thing), ...by(typed)])].slice(0, limit)
}
