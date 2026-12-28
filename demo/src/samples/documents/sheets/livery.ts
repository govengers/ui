// How each sender prints: face, colour, where the name stands, and its mark. These colours are ink on
// somebody's paper, not colours of the application, so they are values and no tokens.
import type { Id } from '../model/types'

export interface Livery {
  /** Running text, and the name at the top where it has a face of its own. */
  face: string
  nameFace?: string
  ink: string
  /** Where the name stands. `band`: white on a bar from edge to edge. */
  head: 'left' | 'right' | 'center' | 'band' | 'rule'
  mark: 'rotor' | 'forks' | 'wave' | 'gauge' | 'gable' | 'cone' | 'crest' | 'lock' | 'racks' | 'none'
  /** Letter size in points. */
  size?: number
}
const sans = (name: string): string => `"Sheet ${name}", var(--ui-font-sans)`
const serif = `"Sheet Ancizar", Georgia, "Times New Roman", serif`

const liveries: Record<Id, Livery> = {
  velbrink: { face: sans('Tasa'), ink: '#1d3f58', head: 'left', mark: 'racks', size: 10.2 },
  harkemper: { face: sans('Dinish'), nameFace: sans('Condensed'), ink: '#14507c', head: 'left', mark: 'rotor' },
  quandel: { face: sans('Asap'), ink: '#d2470b', head: 'band', mark: 'forks' },
  cityworks: { face: sans('Figtree'), ink: '#0b6b5d', head: 'right', mark: 'wave' },
  lohrmann: { face: sans('Typewriter'), ink: '#a3282b', head: 'center', mark: 'none', size: 9 },
  eckwardt: { face: sans('Suse'), ink: '#2d4a8a', head: 'rule', mark: 'gauge' },
  tessmer: { face: serif, ink: '#4b2e2a', head: 'center', mark: 'gable', size: 11.8 },
  brunnhuber: { face: sans('Figtree'), nameFace: sans('Rounded'), ink: '#b3245c', head: 'left', mark: 'cone' },
  halvard: { face: sans('Ysabeau'), ink: '#16305c', head: 'right', mark: 'crest', size: 11 },
  hartig: { face: sans('Epunda'), ink: '#3a3a3a', head: 'right', mark: 'none', size: 10 },
  deichbank: { face: sans('Hanken'), ink: '#0f5132', head: 'rule', mark: 'lock' },
  port: { face: serif, ink: '#0f3d5e', head: 'left', mark: 'crest', size: 11 },
  grotjahn: { face: sans('Typewriter'), ink: '#3d4a2a', head: 'right', mark: 'none', size: 9.5 },
  brackmann: { face: sans('Epunda'), ink: '#4b7a18', head: 'band', mark: 'none', size: 10 },
  luedemann: { face: sans('Hanken'), ink: '#20242c', head: 'rule', mark: 'lock' },
  norvik: { face: sans('Dinish'), ink: '#8a4b12', head: 'center', mark: 'racks' },
  aldenkamp: { face: sans('Suse'), ink: '#0c5a78', head: 'band', mark: 'wave' },
  morvane: { face: sans('Ysabeau'), nameFace: sans('Rounded'), ink: '#6a2c70', head: 'center', mark: 'none', size: 11 },
  stellwagen: { face: serif, ink: '#7a3b16', head: 'center', mark: 'none', size: 11 },
  rindorf: { face: sans('Asap'), ink: '#8c1d22', head: 'left', mark: 'none' },
  ruhnau: { face: sans('Hanken'), ink: '#1b6f8f', head: 'right', mark: 'none' },
  delwick: { face: sans('Figtree'), nameFace: sans('Rounded'), ink: '#8a5a13', head: 'left', mark: 'none' },
}
export const liveryOf = (id: Id): Livery => liveries[id] ?? liveries['velbrink']!
