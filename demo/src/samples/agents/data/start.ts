// The state of Tillerway at the first moment, and the empty one of a company that has just begun.
import type { Setup, State, Version } from '../model'
import { openingScript } from '../play/cues'
import { liveSetup } from '../rules/tests'
import { loopSteps } from './loop'
import { month } from './month'
import { cases, sets } from './cases'
import { agents, people, versionNotes, you } from './people'
import { requests } from './requests'
import { schedules } from './schedules'
import { sources } from './sources'
import { steps } from './steps'
import { docs, messages, threads } from './threads'
import { runsOnScreen } from './today'

/** Every version with its setup: from the live one back, each without what the one after it brought. */
function versions(): Version[] {
  return agents.flatMap((agent) => {
    let setup: Setup = liveSetup(agent)
    return (versionNotes[agent.id] ?? []).map(({ number, at, by, note, was: [now, then] }): Version => {
      const own = setup
      setup = { ...own, instructions: own.instructions.replace(now, then) }
      return { id: `${agent.id}/${number}`, agent: agent.id, number, at, by, note, setup: own }
    })
  })
}

export function startState(opened: number, empty = false): State {
  const base: State = {
    fleet: [{ id: 'fleet', paused: null, you }],
    people, agents, versions: versions(), sources, sets, cases, schedules,
    runs: [...month(runsOnScreen), ...runsOnScreen], steps: [...loopSteps, ...steps], requests, threads, messages, docs, tests: [], entries: [], cues: [], gone: [],
  }
  if (!empty) return openingScript(base, opened)
  return { ...base, agents: [], versions: [], schedules: [], runs: [], steps: [], requests: [], threads: [], messages: [], docs: [], sets: [], cases: [] }
}
