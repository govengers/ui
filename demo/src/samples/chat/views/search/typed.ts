// "from:petra in:drawings glass": what somebody types who knows it becomes filters, as soon as a space follows.
import { withClause, type FacetClause, type FacetDefinition } from '../../../../../../ui/blocks/FacetFilter/facets'
import { holds } from '../../derive/text'

const sign = /(?<=^|\s)([\p{L}]+):([^\s:]+)\s/gu
/** Shorter than what the filter is called: `from:` is its key, this is what a German types. */
const short: Readonly<Record<string, string>> = { von: 'from' }

/** A name that nobody has stays in the words: then nothing is found, and one sees why. */
export function lift(text: string, clauses: readonly FacetClause[], facets: readonly FacetDefinition[]): { text: string; clauses: FacetClause[] } {
  let set = [...clauses]
  const rest = text.replace(sign, (all, typed: string, value: string) => {
    const name = short[typed.toLowerCase()] ?? typed.toLowerCase()
    const facet = facets.find(({ key, label }) => [key, label.toLowerCase()].includes(name))
    const found = facet?.values?.find((each) => holds(value, each.label, each.value))
    if (facet === undefined || found === undefined) return all
    const before = set.find(({ key, negate }) => key === facet.key && !negate)?.values ?? []
    set = withClause(set, { key: facet.key, values: [...new Set([...before, found.value])] })
    return ''
  })
  return { text: rest, clauses: set }
}
