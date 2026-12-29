// The two galleries as Matteo drew them, in centimetres of the building. The sheet is an A3 at 1:100,
// so one unit is a tenth of a millimetre on paper; pages 2 and 3 come closer. Revisions C and D differ in one showcase.

export type Revision = 'C' | 'D'
export interface Case { number: number; x: number; y: number }

export const sheet = { width: 4200, height: 2970, margin: 100 }
/** The outside of the walls. */
export const building = { x: 420, y: 260, width: 3240, height: 1520, wall: 40 }
/** Between gallery 1 and gallery 2, with an opening. */
export const partition = { x: 1660, wall: 30, opening: { y: 880, height: 320 } }
/** Doors as openings in a wall: the ramp in the east, visitors in the west. */
export const ramp = { x: building.x + building.width - building.wall, y: 1260, height: 300 }
export const entrance = { x: building.x, y: 1140, height: 260 }
/** The tall windows of gallery 2 and the two of gallery 1, in the north wall and the west end. */
export const windows: readonly { x: number; width: number }[] = [{ x: 640, width: 300 }, { x: 1120, width: 300 }]

/** A showcase is 1.20 m square. */
export const size = 120
const wallRow = 340
/** So far showcase 7 went towards the door with revision D. */
export const moved = 12

const others: readonly Case[] = [
  // Gallery 1: four on the north side, two in the room.
  { number: 1, x: 560, y: wallRow }, { number: 2, x: 820, y: wallRow }, { number: 3, x: 1080, y: wallRow }, { number: 4, x: 1340, y: wallRow },
  { number: 12, x: 860, y: 1340 }, { number: 13, x: 1180, y: 1340 },
  // Gallery 2: the long row, and one in the room.
  { number: 11, x: 1800, y: wallRow }, { number: 10, x: 2060, y: wallRow }, { number: 9, x: 2320, y: wallRow }, { number: 8, x: 2580, y: wallRow },
  { number: 6, x: 3160, y: wallRow }, { number: 5, x: 3420, y: wallRow },
  { number: 14, x: 2420, y: 1340 },
]
const seven = { number: 7, x: 2870, y: wallRow }
export const sevenAt = (revision: Revision): Case => ({ ...seven, x: seven.x + (revision === 'D' ? moved : 0) })
export const casesOf = (revision: Revision): Case[] => [...others, sevenAt(revision)].sort((one, other) => one.number - other.number)

/** The trolley comes in at the ramp, passes the long row and goes on into gallery 1. */
export const route = 'M 3760 1410 H 3300 C 3080 1410 3040 660 2820 660 H 2040 C 1840 660 1880 1040 1700 1040 H 1240 C 1040 1040 1060 660 860 660 H 640'

/** The free widths along the long row, from wall to wall: what a fitter measures. In centimetres, like everything here. */
export function gapsOf(revision: Revision, from: number, to: number): { from: number; to: number }[] {
  const row = casesOf(revision).filter(({ x, y }) => y === wallRow && x > from && x < to).sort((one, other) => one.x - other.x)
  const edges = [from, ...row.flatMap(({ x }) => [x, x + size]), to]
  return edges.flatMap((edge, index) => (index % 2 === 0 ? [{ from: edge, to: edges[index + 1]! }] : []))
}

export interface Page { title: string; scale: string; view: { x: number; y: number; width: number; height: number }; /** Only this gallery, between these faces of its walls. */ gallery?: { from: number; to: number } }
/** An A3 at 1:75 round one gallery: as large as it can stand with its measures and the title block. */
const closer = (title: string, from: number, to: number): Page => {
  const [width, height] = [42 * 75, 29.7 * 75]
  return { title, scale: '1:75', view: { x: (from + to - width) / 2, y: 50, width, height }, gallery: { from, to } }
}
/** What each page of the drawing shows of it. */
export const pages: readonly Page[] = [
  { title: 'Floor plan, galleries 1 and 2', scale: '1:100', view: { x: 0, y: 0, width: sheet.width, height: sheet.height } },
  closer('Floor plan, gallery 1', building.x + building.wall, partition.x - partition.wall / 2),
  closer('Floor plan, gallery 2', partition.x + partition.wall / 2, building.x + building.width - building.wall),
]
