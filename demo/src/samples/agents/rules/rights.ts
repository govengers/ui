// What a run works by: the version it began with, to its end, also when another one has gone live meanwhile. Only the
// limits are those of today; they count at once.
import type { Cents, Run, Setup, State, ToolRule } from '../model'
import { find, get } from './tables'

export const setupOfRun = (state: State, { agent, version }: Pick<Run, 'agent' | 'version'>): Pick<Setup, 'tools' | 'model'> => find(state, 'versions', `${agent}/${version}`)?.setup ?? get(state, 'agents', agent)
export const rightTo = (state: State, run: Pick<Run, 'agent' | 'version'>, tool: string | undefined): ToolRule | undefined => setupOfRun(state, run).tools.find(({ id }) => id === tool)

/** Which of these amounts it has to ask about: all where it asks every time, else those over what it may do alone. */
export const over = ({ mode, upTo }: Pick<ToolRule, 'mode' | 'upTo'>, amounts: readonly Cents[]): Cents[] => amounts.filter((amount) => mode !== 'alone' || (upTo !== null && amount > upTo))
