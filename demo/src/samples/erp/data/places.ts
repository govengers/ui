// Every place that can hold something: five aisles in two buildings.
import type { Bin } from './model'

/** Racks as they stand: bays across, levels up. */
export const racks = [
  { aisle: 'A', warehouse: 'hall2', bays: 6, levels: 3 },
  { aisle: 'B', warehouse: 'hall2', bays: 5, levels: 2 },
  { aisle: 'C', warehouse: 'hall2', bays: 4, levels: 1 },
  { aisle: 'D', warehouse: 'hall2', bays: 2, levels: 1 },
  { aisle: 'E', warehouse: 'dockside', bays: 6, levels: 1 },
] as const
const placeOf = (aisle: string, bay: number, level: number): string => `${aisle}-${String(bay).padStart(2, '0')}-${level}`

export interface Place { id: string; aisle: string; bay: number; level: number; warehouse: Bin['warehouse'] }
/** Every place there is, filled or not. */
export const places: readonly Place[] = racks.flatMap(({ aisle, warehouse, bays, levels }) => Array.from({ length: bays * levels }, (_, index) => {
  const [bay, level] = [(index % bays) + 1, Math.floor(index / bays) + 1]
  return { id: placeOf(aisle, bay, level), aisle, bay, level, warehouse }
}))
export const warehouseOf = (place: string): Bin['warehouse'] | undefined => places.find((each) => each.id === place)?.warehouse
/** Where trucks stand at Hall 2. */
export const docks = [1, 2, 3, 4] as const
/** Hall 2 feeds production; a transfer that ends there counts for the plan. */
export const inHall = (place: string): boolean => place === 'hall2' || warehouseOf(place) === 'hall2'
