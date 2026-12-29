// Tillerway: where Ormsund Ferries runs its agents. Whose turn is it, yours or the agent's?
//
//   model.ts, data/     what there is, and the seed of Thursday, 19 Nov 2026, 09:42
//   rules/              everything that can be worked out: sums, groups, verdicts, dates
//   play/               what happens by itself: advance(state, now)
//   commands/, act.ts   what a person can do, each with its way back or the reason it was refused
//   store.ts            the one state of the document; marks.ts, messages.ts, routes.ts, search.ts
//   desk/ ...           one folder per view; parts/ is shared by them
import { worldOf } from '../../fake/world'
import type { Sample } from '../sample'
import { messages } from './messages'
import { navigation, routes } from './routes'
import { story } from './story'
import TillerwayShell from './TillerwayShell.vue'

/** The state is Tillerway's own (store.ts), not the fake server's. The search dialog asks for a connection all the same. */
const { define } = worldOf<Record<never, never>, Record<never, never>>()
const world = define({ name: 'tillerway', seed: () => ({}), tables: {}, reads: {}, calls: {} })

const sample: Sample = { company: 'Tillerway', navigation, routes, messages, world, shell: TillerwayShell, story }
export default sample
