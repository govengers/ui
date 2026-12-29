// What a list of files or of found messages is narrowed by: who, where, when. The names and faces come
// from the state; what is ticked becomes the filters of derive/.
import type { FacetClause, FacetDefinition } from '../../../../../ui/blocks/FacetFilter/facets'
import { rangeToDays } from '../../../../../ui/blocks/RangePicker/range'
import { personIn, personOf } from '../derive/places'
import { placeIcon } from '../marks'
import { state } from '../state'
import type { Id, Moment } from '../types'
import type { Words } from '../words'

type Translate = (key: string) => string
export const personFacet = (t: Translate, people: readonly Id[]): FacetDefinition => ({
  key: 'from', label: t('chat.narrow.from'),
  values: [...new Set(people)].map((id) => personOf(state, id)).sort((one, other) => one.name.localeCompare(other.name)).map(({ id, name, app }) => ({ value: id, label: name, ...(app ? { icon: 'bot' as const } : { avatar: true }) })),
})
export const placeFacet = (t: Translate, words: Words, places: readonly Id[]): FacetDefinition => ({
  key: 'in', label: t('chat.narrow.in'),
  values: [...new Set(places)].map((id) => ({ value: id, label: words.where(id), ...(personIn(state, id) ? { avatar: true } : { icon: placeIcon(state.conversations[id]!) }) })).sort((one, other) => one.label.localeCompare(other.label)),
})
export const timeFacet = (t: Translate): FacetDefinition => ({ key: 'at', label: t('chat.narrow.at'), type: 'date', presets: ['today', 'yesterday', 'thisWeek', 'lastWeek', 'last30Days'] })

/** The ticked values of a facet, or those that are ruled out. */
export const chosen = (clauses: readonly FacetClause[], key: string, ruledOut = false): Id[] => clauses.filter((clause) => clause.key === key && (clause.negate ?? false) === ruledOut).flatMap(({ values }) => values)
/** From the first moment of the first day to the last of the last. */
export function timeOf(clauses: readonly FacetClause[]): { since?: Moment | undefined; until?: Moment | undefined } {
  const days = clauses.find(({ key }) => key === 'at')?.days
  if (days === undefined) return {}
  const { from, to } = rangeToDays(days)
  return { ...(from ? { since: `${from}T00:00:00.000` } : {}), ...(to ? { until: `${to}T23:59:59.999` } : {}) }
}
