// The world of Lathwork: tables from seed/, rules in rules/ (pure functions with days and rows),
// reads and calls in server/. A view asks `live.<read>` and sends `calls.<name>`; commands.ts wraps
// the calls with their message and their way back.
import { worldOf } from '../../fake/world'
import type { Shown, Tables } from './model'
import { seedTables } from './seed'
import { assistantCalls } from './server/assistant'
import { issueCalls } from './server/issues'
import { planCalls } from './server/plan'
import { reads } from './server/reads'
import { tables } from './server/tables'

export const world = worldOf<Tables, Shown>().define({
  name: 'projects',
  user: { table: 'people', id: 'ines' },
  // A new workspace has its people, its projects and the cycle it is in, and nothing planned yet.
  keep: ['people', 'projects', 'cycles'],
  seed: seedTables,
  tables,
  reads,
  calls: { ...issueCalls, ...planCalls, ...assistantCalls },
})
export const { live, calls } = world
