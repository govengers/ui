// The racks as somebody stands before them: bays from left to right, the lowest level at the bottom,
// every place there is with what lies in it. Pure; StockPlaces.vue draws it.
import type { Cell, CellGroup } from '../../../../../ui/CellGrid/CellGrid.vue'
import { racks, type Place } from '../data/places'
import type { BinRow } from '../world/rows'

/** A place, and what lies in it if anything does. */
export interface Held extends Place { bin: BinRow | undefined }
type Translate = (key: string, named?: Record<string, unknown>) => string

/** What a search finds: every word in the name or number of the item, the place, or the lot. */
export function findIn(all: readonly Held[], text: string): string[] | null {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return null
  return all.filter(({ id, bin }) => { const told = `${id} ${bin?.item ?? ''} ${bin?.name ?? ''} ${bin?.lot ?? ''}`.toLowerCase(); return words.every((word) => told.includes(word)) }).map(({ id }) => id)
}

export function cellOf({ id, bin }: Held, { t, amount }: { t: Translate; amount: (value: number, unit: string) => string }): Cell {
  if (bin === undefined) return { key: id, label: id, state: 'empty', level: 0 }
  const held = t('erp.stock.fill', { quantity: bin.quantity, capacity: amount(bin.capacity, bin.unit) })
  return { key: id, label: `${t('erp.stock.cell', { place: id, item: bin.name })}, ${held}`, text: String(bin.quantity), note: bin.item, state: bin.state, level: bin.quantity / bin.capacity }
}

/** Without `known` only the racks themselves: nobody has said yet what lies in them. */
export function rackGroups(all: readonly Held[], known: boolean, text: { t: Translate; amount: (value: number, unit: string) => string }): CellGroup[] {
  return racks.map(({ aisle, warehouse, bays, levels }): CellGroup => {
    const down = Array.from({ length: levels }, (_, index) => levels - index)
    const across = Array.from({ length: bays }, (_, index) => index + 1)
    return {
      key: aisle, label: text.t(warehouse === 'dockside' ? 'erp.stock.dockside' : 'erp.stock.aisle', { aisle }), columns: bays, across: across.map(String), down: down.map(String),
      cells: down.flatMap((level) => across.map((bay) => {
        const place = all.find((each) => each.aisle === aisle && each.level === level && each.bay === bay)!
        return known ? cellOf(place, text) : { key: place.id, label: place.id, note: '' }
      })),
    }
  })
}
