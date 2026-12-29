// The racks as somebody stands before them: bays from left to right, the lowest level at the bottom,
// every place there is with what lies in it. Pure; StockPlaces.vue draws it.
import type { Cell, CellGroup } from '../../../../../ui/CellGrid/CellGrid.vue'
import { racks, type Place } from '../data/places'
import { roomFor } from '../rules/stock'
import type { BinRow } from '../world/rows'
import type { Arrival } from '../world/stockReads'

/** A place, what lies in it if anything does, and what the truck brings there tomorrow. */
export interface Held extends Place { bin: BinRow | undefined; coming: readonly Arrival[] }
type Translate = (key: string, named?: Record<string, unknown>) => string
/** `figure`: the number alone, as the language writes it. */
interface Said { t: Translate; amount: (value: number, unit: string) => string; figure: (value: number) => string }

/** How much of what lies in `from` another place takes. What is measured stays in its building. */
export function roomIn(all: readonly Held[], from: string | null | undefined, to: string): number {
  const bin = all.find(({ id }) => id === from)?.bin
  if (bin === undefined || from === to || (bin.state === 'inspection' && all.find(({ id }) => id === to)?.warehouse !== bin.warehouse)) return 0
  return roomFor(all.flatMap((place) => place.bin ?? []), to, bin.item, bin.state, all.flatMap(({ coming }) => coming))
}

/** What a search finds: every word in the name or number of the item, the place, or the lot. */
export function findIn(all: readonly Held[], text: string): string[] | null {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return null
  return all.filter(({ id, bin, coming }) => { const told = [id, bin?.item, bin?.name, bin?.lot, ...(coming ?? []).flatMap((each) => [each.item, each.name])].join(' ').toLowerCase(); return words.every((word) => told.includes(word)) }).map(({ id }) => id)
}

export function cellOf({ id, bin, coming: [first] }: Held, { t, amount, figure }: Said): Cell {
  if (bin === undefined && first !== undefined) return { key: id, label: `${t('erp.stock.cell', { place: id, item: first.name })}, ${amount(first.quantity, first.unit)}`, text: `+${figure(first.quantity)}`, note: first.item, state: 'coming', level: 0 }
  if (bin === undefined) return { key: id, label: id, state: 'empty', level: 0 }
  const held = t('erp.stock.fill', { quantity: figure(bin.quantity), capacity: amount(bin.capacity, bin.unit) })
  return { key: id, label: `${t('erp.stock.cell', { place: id, item: bin.name })}, ${held}`, text: figure(bin.quantity), note: bin.item, state: bin.state, level: bin.quantity / bin.capacity }
}

/** Without `known` only the racks themselves: nobody has said yet what lies in them. */
export function rackGroups(all: readonly Held[], known: boolean, text: Said): CellGroup[] {
  return racks.map(({ aisle, warehouse, bays, levels }): CellGroup => {
    const down = Array.from({ length: levels }, (_, index) => levels - index)
    const across = Array.from({ length: bays }, (_, index) => index + 1)
    return {
      key: aisle, part: text.t(`erp.stock.building.${warehouse}`), label: text.t('erp.stock.aisle', { aisle }), columns: bays, across: across.map(String), down: down.map(String),
      cells: down.flatMap((level) => across.map((bay) => {
        const place = all.find((each) => each.aisle === aisle && each.level === level && each.bay === bay)!
        return known ? cellOf(place, text) : { key: place.id, label: place.id, note: '' }
      })),
    }
  })
}
