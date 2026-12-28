// Strazze: the books of a letterpress print shop.
//   seed.ts      the rows, nothing derived          rules/     what follows from them, without state
//   state/       the books and every derived value  commands/  what can be done, each with its way back
//   acts/        a command with its words and Undo  parts/     what several views draw
//   routes.ts    the views and their addresses      views/     one file per view, its parts beside it
//   actions.ts, marks.ts, messages/, search.ts      what agents call, what states look like, texts, search
//   story.ts     the guided story, from ten open bank lines to a filed return
import { worldOf } from '../../fake/world'
import type { Sample } from '../sample'
import { messages } from './messages'
import { navigation, routes } from './routes'
import { story } from './story'
import StrazzeShell from './StrazzeShell.vue'

/** The books live in state/, not in the fake server. The search dialog asks for a connection all the same. */
const { define } = worldOf<Record<never, never>, Record<never, never>>()
const world = define({ name: 'strazze', seed: () => ({}), tables: {}, reads: {}, calls: {} })

const sample: Sample = { company: 'Strazze', navigation, routes, messages, world, shell: StrazzeShell, story }
export default sample
