// The drawings the shop floor works from: what a finished item measures, and the tubes its frame is
// cut from. The lengths add up to the tube of the parts list (figures.test.ts adds them).

export type CutName = 'rail' | 'cross' | 'foot' | 'tie' | 'leg'
/** Millimetres; `pieces` for one frame. */
export interface Cut { name: CutName; length: number; pieces: number }
export interface Frame {
  drawing: string
  revision: string
  /** Of the worktop, in mm. */
  width: number
  depth: number
  /** From the floor to the top of the worktop: from and to on lifting columns, else one height. */
  heights: [number, number?]
  /** What it stands on. */
  on: 'columns' | 'legs' | 'castors'
  cuts: Cut[]
}
const cut = (name: CutName, length: number, pieces: number): Cut => ({ name, length, pieces })

export const frames: Readonly<Record<string, Frame>> = {
  'WB-1500': { drawing: 'WB-1500-F', revision: 'C', width: 1500, depth: 750, heights: [690, 1340], on: 'columns', cuts: [cut('rail', 1260, 2), cut('tie', 1140, 1), cut('foot', 690, 2), cut('cross', 580, 2)] },
  'WB-2000': { drawing: 'WB-2000-F', revision: 'B', width: 2000, depth: 800, heights: [690, 1340], on: 'columns', cuts: [cut('rail', 1740, 2), cut('tie', 1620, 1), cut('foot', 680, 2), cut('cross', 570, 2)] },
  'PT-1800': { drawing: 'PT-1800-F', revision: 'D', width: 1800, depth: 800, heights: [755], on: 'legs', cuts: [cut('rail', 1560, 1), cut('leg', 640, 4), cut('cross', 640, 2)] },
  'MT-900': { drawing: 'MT-900-F', revision: 'A', width: 900, depth: 600, heights: [675], on: 'castors', cuts: [cut('rail', 740, 2), cut('cross', 440, 2), cut('leg', 435, 4)] },
}
