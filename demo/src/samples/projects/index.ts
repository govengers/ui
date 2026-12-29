// Lathwork: the work of a team that builds one thing together and has a date that will not move.
// Where what is: world.ts (tables, reads, calls), rules/ (the arithmetic), areas.ts (the views),
// commands.ts (what a person can do), words.ts and marks.ts (how days and states are said).
import type { Sample } from '../sample'
import { open, routes } from './areas'
import { messages } from './messages'
import ProjectsShell from './ProjectsShell.vue'
import { story } from './story'
import { world } from './world'

const sample: Sample = {
  company: 'Lathwork',
  navigation: (t) => open.map(({ name, icon }) => ({ name, icon, label: t(`projects.nav.${name}`) })),
  routes, messages, world,
  shell: ProjectsShell, story,
}
export default sample
