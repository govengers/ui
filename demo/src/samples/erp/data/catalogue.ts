// What Tarnholt makes, buys and from whom: work centres, items, parts lists, hours, suppliers,
// customers, people. It does not change while the application runs.
import { shallowRef } from 'vue'
import type { BomLine, Centre, Customer, Item, Language, Op, Person, Supplier } from './model'

export const centres: readonly Centre[] = [
  { op: 'saw', name: 'Saw and laser', hours: 16 },
  { op: 'weld', name: 'Welding', hours: 16 },
  { op: 'coat', name: 'Powder coating', hours: 8 },
  { op: 'assemble', name: 'Assembly', hours: 24 },
  { op: 'pack', name: 'Test and pack', hours: 8 },
]

export const items: readonly Item[] = [
  { id: 'WB-1500', name: 'Lift bench 1500 × 750', unit: 'pcs', cost: 795.68, price: 1284.6, safety: 0, perBin: 10 },
  { id: 'WB-2000', name: 'Lift bench 2000 × 800', unit: 'pcs', cost: 896.38, price: 1486.4, safety: 0, perBin: 8 },
  { id: 'PT-1800', name: 'Packing table 1800 × 800', unit: 'pcs', cost: 319.85, price: 742.85, safety: 6, perBin: 12 },
  { id: 'MT-900', name: 'Mobile test table 900 × 600', unit: 'pcs', cost: 275.03, price: 597.9, safety: 4, perBin: 12 },
  { id: 'DR-4', name: 'Drawer unit, 4 drawers', unit: 'pcs', cost: 104.2, price: 189.5, supplier: 'moorwald', lead: 10, moq: 10, multiple: 5, safety: 8, perBin: 30 },
  { id: 'PS-6', name: 'Power strip, 6 sockets', unit: 'pcs', cost: 23.75, price: 48.45, supplier: 'quindel', lead: 8, moq: 20, multiple: 10, safety: 12, perBin: 80 },
  { id: 'LL-12', name: 'LED light bar 1200', unit: 'pcs', cost: 51.4, price: 96.35, supplier: 'quindel', lead: 8, moq: 10, multiple: 10, safety: 10, perBin: 40 },
  { id: 'AC-650', name: 'Lifting column, 650 mm', unit: 'pcs', cost: 118.4, supplier: 'vestrup', lead: 15, moq: 20, multiple: 10, safety: 10, perBin: 20, second: { supplier: 'karvin', price: 131, lead: 6, quantity: 24 } },
  { id: 'CB-2', name: 'Control box, 2 channels', unit: 'pcs', cost: 64.9, supplier: 'quindel', lead: 12, moq: 24, multiple: 12, safety: 6, perBin: 48 },
  { id: 'HS-4', name: 'Handset, 4 memories', unit: 'pcs', cost: 21.3, supplier: 'quindel', lead: 12, moq: 24, multiple: 12, safety: 10, perBin: 96 },
  { id: 'TP-1500', name: 'Worktop beech 1500 × 750', unit: 'pcs', cost: 138, supplier: 'moorwald', lead: 8, moq: 8, multiple: 4, safety: 4, perBin: 16 },
  { id: 'TP-2000', name: 'Worktop beech 2000 × 800', unit: 'pcs', cost: 188.6, supplier: 'moorwald', lead: 8, moq: 8, multiple: 4, safety: 4, perBin: 12 },
  { id: 'TP-1800', name: 'Worktop laminate 1800 × 800', unit: 'pcs', cost: 92.4, supplier: 'moorwald', lead: 8, moq: 10, multiple: 10, safety: 0, perBin: 24 },
  { id: 'TP-900', name: 'Worktop laminate 900 × 600', unit: 'pcs', cost: 38.6, supplier: 'moorwald', lead: 8, moq: 10, multiple: 10, safety: 5, perBin: 40 },
  { id: 'TU-6060', name: 'Steel tube 60 × 60 × 3', unit: 'm', cost: 9.8, supplier: 'radevik', lead: 8, moq: 120, multiple: 60, safety: 60, perBin: 240 },
  { id: 'CS-125', name: 'Castor 125 mm, with brake', unit: 'pcs', cost: 11.6, supplier: 'tillmark', lead: 6, moq: 20, multiple: 20, safety: 16, perBin: 120 },
  { id: 'PC-7016', name: 'Powder coat, anthracite', unit: 'kg', cost: 7.9, supplier: 'ebersroth', lead: 5, moq: 25, multiple: 25, safety: 10, perBin: 100 },
  { id: 'LF-M10', name: 'Levelling foot M10', unit: 'pcs', cost: 2.15, supplier: 'nettbrook', lead: 3, moq: 100, multiple: 100, safety: 100, perBin: 600 },
  { id: 'FK-8', name: 'Fixing kit M8', unit: 'pcs', cost: 3.8, supplier: 'nettbrook', lead: 3, moq: 50, multiple: 50, safety: 40, perBin: 300 },
]
/** An item has its name in every language the works speak, as the item texts of a real system have. */
const german: Readonly<Record<string, string>> = {
  'WB-1500': 'Hubwerkbank 1500 × 750', 'WB-2000': 'Hubwerkbank 2000 × 800', 'PT-1800': 'Packtisch 1800 × 800', 'MT-900': 'Fahrbarer Prüftisch 900 × 600', 'DR-4': 'Schubladenblock, 4 Schubladen',
  'PS-6': 'Steckdosenleiste, 6-fach', 'LL-12': 'LED-Lichtleiste 1200', 'AC-650': 'Hubsäule, 650 mm', 'CB-2': 'Steuerung, 2 Kanäle', 'HS-4': 'Handschalter, 4 Speicherplätze',
  'TP-1500': 'Arbeitsplatte Buche 1500 × 750', 'TP-2000': 'Arbeitsplatte Buche 2000 × 800', 'TP-1800': 'Arbeitsplatte Laminat 1800 × 800', 'TP-900': 'Arbeitsplatte Laminat 900 × 600',
  'TU-6060': 'Stahlrohr 60 × 60 × 3', 'CS-125': 'Lenkrolle 125 mm, mit Bremse', 'PC-7016': 'Pulverlack, anthrazit', 'LF-M10': 'Stellfuß M10', 'FK-8': 'Befestigungssatz M8',
}
/** The language of whoever is signed in (the call `saveLanguage`): the names below follow it, on a page, too. */
export const language = shallowRef<Language>('en')
const byId: Readonly<Record<Language, ReadonlyMap<string, Item>>> = {
  en: new Map(items.map((item) => [item.id, item])),
  de: new Map(items.map((item) => [item.id, { ...item, name: german[item.id] ?? item.name }])),
}
export const itemOf = (id: string): Item => byId[language.value].get(id) ?? raise(`there is no item ${id}`)
function raise(message: string): never {
  throw new TypeError(message)
}

/** Every bench needs these per piece at assembly, beside its own worktop. */
const lift = (top: string): BomLine[] => [{ part: 'AC-650', per: 2, op: 'assemble' }, { part: 'CB-2', per: 1, op: 'assemble' }, { part: 'HS-4', per: 1, op: 'assemble' }, { part: top, per: 1, op: 'assemble' }]
const feet: BomLine[] = [{ part: 'LF-M10', per: 4, op: 'assemble' }, { part: 'FK-8', per: 1, op: 'assemble' }]
const boms: Readonly<Record<string, readonly BomLine[]>> = {
  'WB-1500': [{ part: 'TU-6060', per: 6.2, op: 'saw' }, { part: 'PC-7016', per: 0.8, op: 'coat' }, ...lift('TP-1500'), ...feet],
  'WB-2000': [{ part: 'TU-6060', per: 7.6, op: 'saw' }, { part: 'PC-7016', per: 1, op: 'coat' }, ...lift('TP-2000'), ...feet],
  'PT-1800': [{ part: 'TU-6060', per: 5.4, op: 'saw' }, { part: 'PC-7016', per: 0.7, op: 'coat' }, { part: 'TP-1800', per: 1, op: 'assemble' }, ...feet],
  'MT-900': [{ part: 'TU-6060', per: 4.1, op: 'saw' }, { part: 'PC-7016', per: 0.5, op: 'coat' }, { part: 'CS-125', per: 4, op: 'assemble' }, { part: 'TP-900', per: 1, op: 'assemble' }, { part: 'FK-8', per: 1, op: 'assemble' }],
}
/** The parts of a finished item; none for a bought one. */
export const bomOf = (item: string): readonly BomLine[] => boms[item] ?? []
export const isMade = (item: string): boolean => item in boms
/** What customers buy: benches and tables that are made here, and what goes with them from stock. */
export const products: readonly string[] = items.filter((item) => item.price !== undefined).map((item) => item.id)

/** Hours per piece at each work centre. */
const routing: Readonly<Record<string, Record<Op, number>>> = {
  'WB-1500': { saw: 0.6, weld: 1.1, coat: 0.4, assemble: 1.8, pack: 0.5 },
  'WB-2000': { saw: 0.7, weld: 1.3, coat: 0.5, assemble: 2, pack: 0.5 },
  'PT-1800': { saw: 0.5, weld: 0.75, coat: 0.35, assemble: 0.8, pack: 0.3 },
  'MT-900': { saw: 0.4, weld: 0.8, coat: 0.3, assemble: 0.7, pack: 0.25 },
}
export const hoursPer = (item: string, op: Op): number => routing[item]?.[op] ?? 0
/** What an hour in the hall costs. */
export const hourRate = 58

/** Orders above this sum wait for the head of operations. */
export const approvalLimit = 5000

export const suppliers: readonly Supplier[] = [
  { id: 'vestrup', name: 'Vestrup Motion', city: 'Kolding, DK', contact: 'Mads Overgaard', deliveries: 24, lateDeliveries: 7, late: [0, 2, 0, 0, 4, 0, 1, 0, 6, 0, 0, 8], freeFreight: 3000, freight: 48 },
  { id: 'karvin', name: 'Karvin Antriebe', city: 'Linz, AT', contact: 'Elfriede Pichler', deliveries: 17, lateDeliveries: 1, late: [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0], freeFreight: 5000, freight: 62 },
  { id: 'quindel', name: 'Quindel Elektronik', city: 'Bamberg, DE', contact: 'Sven Aumüller', deliveries: 25, lateDeliveries: 1, late: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2], freeFreight: 2000, freight: 24.5 },
  { id: 'moorwald', name: 'Moorwald Holzwerk', city: 'Leer, DE', contact: 'Okka Janssen', deliveries: 33, lateDeliveries: 4, late: [0, 0, 1, 0, 0, 0, 0, 3, 0, 0, 0, 0], freeFreight: 2500, freight: 85 },
  { id: 'radevik', name: 'Radevik Stahl', city: 'Hagen, DE', contact: 'Dieter Lohkamp', deliveries: 25, lateDeliveries: 2, late: [0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0], freeFreight: 1500, freight: 95 },
  { id: 'tillmark', name: 'Tillmark Castors', city: 'Venlo, NL', contact: 'Joost Hendriks', deliveries: 20, lateDeliveries: 2, late: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], freeFreight: 750, freight: 18.9 },
  { id: 'ebersroth', name: 'Ebersroth Coatings', city: 'Hof, DE', contact: 'Anja Zeitler', deliveries: 33, lateDeliveries: 1, late: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], freeFreight: 500, freight: 21 },
  { id: 'nettbrook', name: 'Nettbrook Fasteners', city: 'Minden, DE', contact: 'Uwe Rathert', deliveries: 76, lateDeliveries: 1, late: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], freeFreight: 250, freight: 9.8 },
]

/** Percent of a year's deliveries that came on the confirmed day. */
export const onTime = ({ deliveries, lateDeliveries }: Supplier): number => Math.round(((deliveries - lateDeliveries) / deliveries) * 100)

/** `terms`: days net. The numbers are of the range that is kept free for films and samples: they reach nobody. */
export const customers: readonly Customer[] = [
  { id: 'aldervik', name: 'Aldervik Instruments', contact: 'Ingrid Solheim', phone: '+49 171 3920012', deliverTo: 'Goods in, door 4', city: 'Kiel', terms: 30 },
  { id: 'birkmoor', name: 'Birkmoor Medical', contact: 'Dr. Paul Wendt', phone: '+49 171 3920027', deliverTo: 'Building C, ground floor', city: 'Tuttlingen', terms: 14 },
  { id: 'dreyholt', name: 'Dreyholt Elektrobau', contact: 'Nadine Kuhlmann', phone: '+49 171 3920033', deliverTo: 'Yard, ramp 1', city: 'Bielefeld', terms: 30 },
  { id: 'ellerbrook', name: 'Ellerbrook College', contact: 'Tom Ashdown', phone: '+49 171 3920048', deliverTo: 'Workshop wing, side entrance', city: 'Hanover', terms: 30 },
  { id: 'hartlage', name: 'Hartlage Tools', contact: 'Renate Hartlage', phone: '+49 171 3920051', deliverTo: 'Main gate', city: 'Osnabrück', terms: 14 },
  { id: 'kettwich', name: 'Kettwich Drives', contact: 'Silke Aretz', phone: '+49 171 3920064', deliverTo: 'Hall 3, gate B', city: 'Oldenburg', terms: 30 },
  { id: 'ostrand', name: 'Ostrand Logistics', contact: 'Mehmet Yıldız', phone: '+49 171 3920070', deliverTo: 'Dock 12', city: 'Bremen', terms: 45 },
  { id: 'pellwitz', name: 'Pellwitz Labs', contact: 'Clara Nowak', phone: '+49 171 3920085', deliverTo: 'Lab building, goods lift', city: 'Jena', terms: 30 },
  { id: 'rimsdal', name: 'Rimsdal Robotics', contact: 'Jan-Erik Thorsen', phone: '+49 171 3920092', deliverTo: 'Test hall, gate 2', city: 'Flensburg', terms: 30 },
  { id: 'solvenna', name: 'Solvenna Optics', contact: 'Beatrix Lang', phone: '+49 171 3920006', deliverTo: 'Clean room lock, call ahead', city: 'Wetzlar', terms: 30 },
]

export const people: readonly Person[] = [
  { id: 'marit', name: 'Marit Oldenkamp', role: 'operations' },
  { id: 'jonas', name: 'Jonas Feyl', role: 'sales' },
  { id: 'tamara', name: 'Tamara Wiesing', role: 'purchasing' },
  { id: 'karim', name: 'Karim Boulad', role: 'warehouse' },
  { id: 'doerte', name: 'Dörte Haspel', role: 'assembly' },
  { id: 'emil', name: 'Emil Sandkamp', role: 'saw' },
  { id: 'plan', name: 'Plan', role: 'plan' },
]
