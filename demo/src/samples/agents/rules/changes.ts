// What a draft changes, one by one, as the bar counts it and the sheet shows it.
import type { Agent, Setup, ToolRule } from '../model'
import { liveSetup, setupOf } from './tests'

export type SetupChange =
  | { kind: 'tool'; tool: ToolRule; before: ToolRule | null }
  | { kind: 'text'; before: string; after: string }
  | { kind: 'field'; field: 'model' | 'perRun' | 'sameStep' | 'minutes'; before: Setup[keyof Setup]; after: Setup[keyof Setup] }

export const sameRule = (left: ToolRule | undefined, right: ToolRule | undefined): boolean => left?.mode === right?.mode && left?.upTo === right?.upTo
/** How often people had to answer for it this month. */
export const askedOf = ({ asked }: ToolRule): number => (asked === null ? 0 : asked.approved + asked.changed + asked.declined)

export const changesOf = (agent: Agent): SetupChange[] => (agent.draft === null ? [] : changesBetween(liveSetup(agent), setupOf(agent)))
export function changesBetween(live: Setup, next: Setup): SetupChange[] {
  return [
    ...next.tools.flatMap((tool): SetupChange[] => {
      const before = live.tools.find((each) => each.id === tool.id) ?? null
      return before !== null && sameRule(before, tool) ? [] : [{ kind: 'tool', tool, before }]
    }),
    ...(live.instructions === next.instructions ? [] : [{ kind: 'text', before: live.instructions, after: next.instructions } as const]),
    ...(['model', 'perRun', 'sameStep', 'minutes'] as const).flatMap((field): SetupChange[] => (live[field] === next[field] ? [] : [{ kind: 'field', field, before: live[field], after: next[field] }])),
  ]
}
