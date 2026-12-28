// What a Checklist shows, and where it stands. The page asks the same rules: may this be filed yet?
import type { RouteLocationRaw } from 'vue-router'

/**
 * `open` still to do, `running` being done or looked at, `done`, `warning` one can go on in spite of it,
 * `failed` it stands in the way, `skipped` it does not have to be done any more.
 */
export type CheckState = 'open' | 'running' | 'done' | 'warning' | 'failed' | 'skipped'

export interface Check {
  key: string
  /** What has to be so, or what has to be done. */
  label: string
  state: CheckState
  /** What is wrong and with what, or how far it is: "Halvorsen Energy, 418.60 EUR". */
  text?: string | undefined
  /** The way to settle it: the words of its Button. */
  action?: string | undefined
  /** Where that Button leads; without it the list emits `settle`. */
  to?: RouteLocationRaw | undefined
  /** Only a person can say so: a box to tick, `open` or `done`. */
  manual?: boolean | undefined
  /** What it belongs to in a long list: "Bank", "Invoices". */
  group?: string | undefined
}

/** The checks by their group, in the order in which the groups come. */
export function groupsOf(checks: readonly Check[]): { name: string | undefined; checks: Check[] }[] {
  const groups = new Map<string | undefined, Check[]>()
  for (const check of checks) groups.set(check.group, [...groups.get(check.group) ?? [], check])
  return [...groups].map(([name, all]) => ({ name, checks: all }))
}

export interface Standing {
  /** How many of the `total` are done; what was skipped does not count. */
  done: number
  total: number
  /** What stands in the way, in the order of the list. A warning does not. */
  blocking: Check[]
  /** What one looks at first: what failed, what runs, what comes next. */
  current: Check | undefined
}

export function standing(checks: readonly Check[]): Standing {
  const counted = checks.filter(({ state }) => state !== 'skipped')
  const first = (state: CheckState): Check | undefined => counted.find((check) => check.state === state)
  return {
    done: counted.filter(({ state }) => state === 'done').length,
    total: counted.length,
    blocking: counted.filter(({ state }) => state === 'failed' || state === 'running' || state === 'open'),
    current: first('failed') ?? first('running') ?? first('open') ?? first('warning'),
  }
}
