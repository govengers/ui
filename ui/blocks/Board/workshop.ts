// The bicycle workshop of Board's demo: its repairs, what its server does with them, and the frame that
// gives a board its connection. Only for the demo; nobody copies it.
import { computed, defineComponent, h, onScopeDispose, provide, type PropType, type SlotsType } from 'vue'
import { createLivePair, type LiveConnection, type WebSocketLike } from '@/api/runtime'
import { livePairKey } from '@/api/vue'
import { createFakeEngine, type FakeEngine } from '@/fake/engine'
import { Refusal } from '@/fake/query'
import { finite, nonEmpty, oneOf, optional } from '@/fake/rules'
import { worldOf } from '@/fake/world'
import { provideUndo } from '../../undo'

export const places = ['in', 'parts', 'stand', 'ride', 'ready'] as const
export type Stage = (typeof places)[number]
export interface Repair {
  id: string
  number: string
  bike: string
  stage: Stage
  rank: number
  /** Hours of work; null before somebody looked at it. */
  hours: number | null
  /** The day it is promised for. */
  due: string | null
  mechanic: string | null
  /** What holds it up. */
  waits: string | null
  /** Somebody rides it, or did after the repair. */
  ridden: boolean
}
type Row = [number: number, bike: string, stage: Stage, hours: number | null, due: number, mechanic: string | null, waits?: string | undefined]

const [jonna, emre, pelle] = ['Jonna Krüger', 'Emre Aksoy', 'Pelle Nyström']
const rows: readonly Row[] = [
  [1192, 'City bike, flat tyre at the back', 'in', 0.5, 0, null],
  [1194, 'Child’s bike, brakes and chain', 'in', 1, 1, null],
  [1195, 'Touring bike, yearly service', 'in', 2.25, 3, null],
  [1196, 'E-bike, battery lock is stuck', 'in', 0.75, 4, null],
  [1186, 'Racing bike, left shifter broken', 'parts', 1.5, 2, pelle, 'Shifter is on its way'],
  [1181, 'Folding bike, hinge pin worn', 'parts', 1, -1, emre, 'Maker has not answered'],
  [1187, 'E-bike, motor cuts out uphill', 'stand', 2, 0, jonna],
  [1184, 'Cargo bike, rear brake drags', 'stand', 1.5, 1, emre],
  [1189, 'Trekking bike, chain and cassette', 'stand', 1.25, 1, pelle],
  [1183, 'Gravel bike, tubeless tyres', 'ride', 0.75, 1, emre],
  [1179, 'Racing bike, new headset', 'ready', 1.25, -1, pelle],
  [1185, 'City bike, dynamo and lamp', 'ready', 0.75, 0, jonna],
  [1172, 'Tandem, rear wheel rebuilt', 'ready', 3.5, 0, jonna],
  [1180, 'Child’s bike, training wheels off', 'ready', 0.25, 1, emre],
  [1176, 'Mountain bike, fork service', 'ready', 2.5, 1, pelle],
  [1177, 'City bike, saddle and grips', 'ready', 0.5, 2, emre],
  [1168, 'Touring bike, bottom bracket', 'ready', 1, 3, pelle],
]

const day = (from: number): string => {
  const date = new Date()
  date.setDate(date.getDate() + from)
  date.setHours(17, 0, 0, 0)
  return date.toISOString()
}
function repairs(given: readonly Row[]): Repair[] {
  const last = new Map<Stage, number>()
  return given.map(([number, bike, stage, hours, due, mechanic, waits]) => {
    last.set(stage, (last.get(stage) ?? 0) + 1024)
    return { id: `r-${number}`, number: `R-${number}`, bike, stage, rank: last.get(stage)!, hours, due: day(due), mechanic, waits: waits ?? null, ridden: stage === 'ride' || stage === 'ready' }
  })
}
/** The week before Easter: everybody brings the bike at once, and half of them nobody has looked at yet. Always the same ones. */
function rush(): Row[] {
  const bikes = ['City bike', 'E-bike', 'Touring bike', 'Racing bike', 'Child’s bike', 'Cargo bike', 'Folding bike', 'Mountain bike', 'Gravel bike', 'Dutch bike', 'Tandem', 'Trailer', 'City bike', 'E-bike', 'City bike']
  /** What is wrong, the hours where somebody has looked at it already, and the kinds it can be wrong with: most have pedals and a chain, a trailer has neither. */
  const jobs: [string, number | null, only?: string[]][] = [
    ['yearly service', 1.5], ['yearly service', 1.5], ['brakes squeal', null], ['rear brake drags', 0.75], ['chain and cassette', 1.25], ['gears skip under load', null], ['clicks when climbing, somewhere near the pedals', null],
    ['new saddle and grips', 0.25], ['bottom bracket', 1.75], ['handlebar higher', 0.5], ['two spokes broken', 1.25], ['wheel out of true', 1], ['flat tyre at the back', 0.75], ['flat tyre', 0.5],
    ['lamp does not work', null, ['City bike', 'Dutch bike', 'Touring bike', 'E-bike']], ['mudguard rattles', 0.25, ['City bike', 'Dutch bike', 'Touring bike']], ['mudguards and a rack', 1, ['Gravel bike', 'City bike']],
    ['lock is stuck, key broken off', null, ['City bike', 'Dutch bike', 'E-bike']], ['winter tyres off', 0.5, ['City bike', 'E-bike', 'Touring bike']], ['battery does not charge', null, ['E-bike']], ['hinge has play', null, ['Folding bike']],
    ['flat tyre', 0.5, ['Trailer']], ['hitch is loose', 0.25, ['Trailer']], ['cover torn', null, ['Trailer']],
  ]
  const waits = ['Rim ordered', 'Waits for the customer to call back', 'Cassette is on its way', 'Maker has not answered']
  // A die that falls the same way every time.
  let seed = 7
  const die = (sides: number): number => ((seed = (seed * 48_271) % 2_147_483_647) % sides)
  const made = Array.from({ length: 200 }, (_, index): Row => {
    const stage = index < 96 ? 'in' : index < 118 ? 'parts' : index < 121 ? 'stand' : index < 126 ? 'ride' : 'ready'
    const bike = bikes[die(bikes.length)]!
    const fitting = jobs.filter(([, , only]) => only?.includes(bike) ?? bike !== 'Trailer')
    const [job, hours] = fitting[die(fitting.length)]!
    return [1200 + index, `${bike}, ${job}`, stage, stage === 'in' ? hours : hours ?? 1 + die(5) / 4, die(9) - (die(8) === 0 ? 1 : 0), stage === 'in' ? null : [jonna!, emre!, pelle!][die(3)]!, stage === 'parts' ? waits[die(waits.length)] : undefined]
  })
  made[97]![1] = 'Mountain bike, fell over in the garage, please look at everything before the tour on Friday'
  // What is late already was put on top.
  return [...made.filter(([, , , , due]) => due < 0), ...made.filter(([, , , , due]) => due >= 0)]
}

function refuse(why: string): never {
  const refusal = new Refusal('conflict')
  refusal.body.message = why
  throw refusal
}
const { call, define } = worldOf<{ repairs: Repair[] }>()
const world = (given: readonly Row[]) => define({
  name: 'workshop',
  seed: () => ({ repairs: repairs(given) }),
  tables: { repairs: { fields: { number: 'string', bike: { type: 'string', search: true }, stage: { type: 'enum', enum: places }, rank: 'float', due: 'time', mechanic: 'string' }, sort: ['rank'], maximum: 500 } },
  calls: {
    moveRepair: call({
      upserts: 'repairs',
      body: { stage: oneOf(places), rank: optional(finite) },
      run(context, { id }: { id: string }, { stage, rank }) {
        const repair = context.get('repairs', id)
        if (stage === 'ready' && !repair.ridden) refuse('Nobody has ridden it since the repair. Take it for a test ride first.')
        // Taken back from there it was not ridden.
        const ridden = stage === 'ride' || stage === 'ready' || (repair.ridden && repair.stage !== 'ride')
        return context.update('repairs', id, { stage, rank: rank ?? repair.rank, ridden })!
      },
    }),
    createRepair: call({
      upserts: 'repairs',
      body: { bike: nonEmpty, stage: oneOf(places), rank: finite },
      run(context, _: object, { bike, stage, rank }) {
        const same = context.tables.repairs.find((repair) => repair.bike.toLowerCase() === bike.toLowerCase())
        if (same) refuse(`It is here already, as ${same.number}.`)
        const number = Math.max(1200, ...context.tables.repairs.map((repair) => Number(repair.number.slice(2)))) + 1
        return context.insert('repairs', { id: `r-${number}`, number: `R-${number}`, bike, stage, rank, hours: null, due: null, mechanic: null, waits: null, ridden: false })
      },
    }),
  },
})
const usual = world(rows)
export const { live, calls } = usual

export type Shop = FakeEngine<{ repairs: Repair[] }>
/** A workshop of its own; `rush`: with 200 repairs, `none`: on its first day. */
export const openShop = (size: 'usual' | 'rush' | 'none' = 'usual', options: { latency?: number } = {}): Shop => createFakeEngine(size === 'usual' ? usual : world(size === 'rush' ? rush() : []), options) as Shop

/** A socket that never answers. */
class Silent implements WebSocketLike {
  readyState = 0
  onopen: WebSocketLike['onopen'] = null
  onmessage: WebSocketLike['onmessage'] = null
  onclose: WebSocketLike['onclose'] = null
  onerror: WebSocketLike['onerror'] = null
  send(_data: string) {}
  close(_code?: number, _reason?: string) {}
}

/** Gives what is in it the connection to a workshop, and with `history` a way to take moves back. */
export const InShop = defineComponent({
  props: { shop: { type: Object as PropType<Shop>, required: true }, silent: Boolean, history: Boolean },
  slots: Object as SlotsType<{ default: { connection: LiveConnection } }>,
  setup(props, { slots }) {
    const pair = createLivePair({ identity: () => 'workshop', client: { baseURL: '/api/v1', fetch: props.shop.fetch }, connection: { url: 'ws://workshop/api/v1/socket', WebSocket: props.silent ? Silent : props.shop.WebSocket } })
    onScopeDispose(() => pair.end())
    provide(livePairKey, computed(() => pair))
    if (props.history) provideUndo()
    // The height is not the screen's: an example stands in a frame that is as high as what is in it.
    return () => h('div', { style: { '--ui-board-h': '30rem', minWidth: 0 } }, slots.default?.({ connection: pair.connection }))
  },
})
