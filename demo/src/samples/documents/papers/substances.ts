// Safety data sheets, cut down to one page. CAS numbers and hazard statements are the real ones of
// the substance; the products and makers are invented.
import type { Sheet, SubstanceSheet } from './types'

const phrases = {
  H221: 'Flammable gas', H226: 'Flammable liquid and vapour', H225: 'Highly flammable liquid and vapour', H242: 'Heating may cause a fire', H272: 'May intensify fire; oxidiser',
  H280: 'Contains gas under pressure; may explode if heated', H302: 'Harmful if swallowed', H314: 'Causes severe skin burns and eye damage', H319: 'Causes serious eye irritation',
  H331: 'Toxic if inhaled', H335: 'May cause respiratory irritation', H336: 'May cause drowsiness or dizziness', H400: 'Very toxic to aquatic life', H410: 'Very toxic to aquatic life with long lasting effects',
} as const
type Phrase = keyof typeof phrases

interface Substance {
  product: string
  cas: string
  signal: SubstanceSheet['signal']
  hazards: readonly Phrase[]
  use: string
  store: string
  spill: string
  aid: string
}
export const substances: Record<string, Substance> = {
  ammonia: { product: 'Ammonia, anhydrous (R 717)', cas: '7664-41-7', signal: 'Danger', hazards: ['H221', 'H280', 'H331', 'H314', 'H400'], use: 'Refrigerant in the plants of all three sites. Charge: Nordhafen 1,850 kg, Ostertor 920 kg, Brückenfeld 640 kg.', store: 'Only in the plant and in the receivers. No cylinders on site.', spill: 'Leave, warn, shut the emergency valve from outside. Knock vapour down with a water spray; keep the water out of the drain.', aid: 'Fresh air, half-upright. Rinse eyes and skin with water for 15 minutes. Always call a doctor.' },
  glycol: { product: 'Propylene glycol, food grade', cas: '57-55-6', signal: 'none', hazards: [], use: 'Heating of the floors under the cold rooms, mixed 35 per cent with water.', store: 'Closed drums, frost free, away from oxidisers.', spill: 'Soak up with binder. The floor gets slippery.', aid: 'Rinse eyes with water. Swallowed: drink water, call a doctor if unwell.' },
  oil: { product: 'Refrigeration oil PAO 68', cas: '68037-01-4', signal: 'none', hazards: [], use: 'Screw compressors at all sites.', store: 'Closed cans in the oil room, on a tray. An open can takes up water.', spill: 'Soak up with binder, into the drum for oily waste.', aid: 'Wash skin with soap. Oil under the skin from a high-pressure leak: hospital at once.' },
  acid: { product: 'Battery acid, sulphuric acid 37%', cas: '7664-93-9', signal: 'Danger', hazards: ['H314'], use: 'Topping up is done by the workshop only. Trucks charge at the marked places.', store: 'Two canisters at most, in the tray beside the eye shower.', spill: 'Neutralise with soda, rinse with much water.', aid: 'Rinse for 15 minutes under the eye shower, lids open. Call 112.' },
  peracetic: { product: 'Disinfectant with peracetic acid 5%', cas: '79-21-0', signal: 'Danger', hazards: ['H242', 'H302', 'H314', 'H335', 'H410'], use: 'Drains and door seals, diluted to 0.5 per cent, on the last Friday of the month.', store: 'Upright, vented cap, below 25 \u00b0C, never beside the acid.', spill: 'Dilute with much water. Never use sawdust or cloths: fire.', aid: 'Rinse eyes and skin at once. Fresh air. Call a doctor.' },
  descaler: { product: 'Descaler with citric acid', cas: '77-92-9', signal: 'Warning', hazards: ['H319'], use: 'Evaporative condensers, twice a year.', store: 'Dry, closed bags.', spill: 'Sweep up dry, rinse the rest.', aid: 'Rinse eyes with water for several minutes; take out contact lenses.' },
  r449a: { product: 'Refrigerant R 449A', cas: 'mixture', signal: 'Warning', hazards: ['H280'], use: 'Air conditioning of the offices and the docks, 14 kg in three devices.', store: 'No cylinders on site; the service company brings its own.', spill: 'Air the room from below, the gas is heavier than air. No open fire.', aid: 'Fresh air. Frostbite: thaw with lukewarm water, do not rub.' },
  isopropanol: { product: 'Isopropyl alcohol 70%', cas: '67-63-0', signal: 'Danger', hazards: ['H225', 'H319', 'H336'], use: 'Cleaning temperature probes at the docks.', store: 'One litre at each dock, the rest in the fire-proof cabinet.', spill: 'Take away flames and chargers, soak up, air the room.', aid: 'Rinse eyes with water. Fresh air.' },
  thaw: { product: 'De-icing salt for ramps', cas: '7647-14-5', signal: 'none', hazards: [], use: 'Ramps and stairs outside. Never inside the cold rooms.', store: 'Dry, in the yellow boxes at the gates.', spill: 'Sweep up.', aid: 'Rinse eyes with water.' },
}

export function substance(key: string): Sheet[] {
  const { product, cas, signal, hazards, use, store, spill, aid } = substances[key]!
  return [{
    kind: 'substance', from: 'velbrink', product: { id: 'title', text: product }, cas, signal,
    hazards: hazards.map((code) => ({ id: `hazard-${code}`, label: code, text: phrases[code] })),
    sections: [
      { id: 'use', heading: 'Where we use it', text: use },
      { id: 'store', heading: 'Storage', text: store },
      { id: 'spill', heading: 'When it leaks', text: spill },
      { id: 'aid', heading: 'First aid', text: aid },
    ],
  }]
}
