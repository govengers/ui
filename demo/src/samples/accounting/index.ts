// Strazze: the books of a letterpress print shop.
//   seed.ts      the rows, nothing derived          rules/     what follows from them, without state
//   state/       the books and every derived value  commands/  what can be done, each with its way back
//   acts/        a command with its words and Undo  parts/     what several views draw
//   routes.ts    the views and their addresses      views/     one file per view, its parts beside it
//   actions.ts, marks.ts, messages/, search.ts      what agents call, what states look like, texts, search
//   story.ts     the guided story, from ten open bank lines to a filed return
//   world.ts     the server of the inbox: which notice was read
import type { Sample } from '../sample'
import { messages } from './messages'
import { navigation, routes } from './routes'
import { story } from './story'
import StrazzeShell from './StrazzeShell.vue'
import { world } from './world'

const sample: Sample = { company: 'Strazze', navigation, routes, messages, world, shell: StrazzeShell, story }
export default sample
