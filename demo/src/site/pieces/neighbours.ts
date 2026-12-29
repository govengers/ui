// Other pieces and guides by their address, with what a list of them shows.
import { groups, pieces } from 'virtual:pieces'
import { pieces as catalog } from 'virtual:catalog'
import type { Neighbour } from './PieceRow.vue'

const entries = new Map(pieces.map(entry => [entry.path, entry]))
/** The catalog also knows the guides. */
const titles = new Map(catalog.map(({ to, name }) => [to.slice(1), name]))

/** Every piece as the lists beside a page show them: group after group. */
export const inOrder = groups.flatMap(group => pieces.filter(piece => piece.group === group))

export const nameOf = (path: string): string => entries.get(path)?.name ?? titles.get(path) ?? path
export const neighbour = (path: string, why?: string): Neighbour => ({ path, name: nameOf(path), entry: entries.get(path), why })
