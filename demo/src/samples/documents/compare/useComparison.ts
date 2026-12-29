// Two versions of a document held against each other: which two is in the address, their texts come as
// parts that keep their name through every version, and what a change comes to is said with it.
import { computed, type ComputedRef } from 'vue'
import { useLive, type LiveRead } from '@/api/vue'
import { textIn, useAddress } from '../../../../../ui/address'
import type { DiffBlock } from '../../../../../ui/blocks/Diff/diff'
import type { Id } from '../model/types'
import { textOf } from '../papers'
import { changesBetween } from '../rules/compare'
import { useWords } from '../words'
import { live, type DocumentData, type ShownVersion } from '../world'

export interface Comparison {
  read: LiveRead<DocumentData>
  data: ComputedRef<DocumentData | undefined>
  /** The older one of the two, as the address has it. */
  from: ComputedRef<ShownVersion | undefined>
  to: ComputedRef<ShownVersion | undefined>
  choose(side: 'from' | 'to', version: number): void
  /** null: the version has no text. */
  before: ComputedRef<DiffBlock[] | null>
  after: ComputedRef<DiffBlock[] | null>
}

/** The first sentence, or as much of it as two lines hold. */
function begin(text: string): string {
  const sentence = /^.*?[.;:](?=\s|$)/.exec(text)?.[0] ?? text
  return sentence.length > 72 ? `${sentence.slice(0, 70).trimEnd()}…` : sentence
}

export function useComparison(id: () => Id): Comparison {
  const { query, write } = useAddress()
  const words = useWords()
  const read = useLive(live.document, () => ({ id: id() }))
  const data = computed(() => (read.data.value?.document.id === id() ? read.data.value : undefined))
  const asked = (side: 'from' | 'to'): ShownVersion | undefined => data.value?.versions.find(({ number }) => number === Number(textIn(query.value, side)))
  /** Without a word in the address: the current one, and the one before it. */
  const to = computed(() => asked('to') ?? data.value?.versions[0])
  const from = computed(() => asked('from') ?? data.value?.versions.find(({ number }) => number < (to.value?.number ?? 0)) ?? to.value)

  const changes = computed(() => (from.value?.paper && to.value?.paper ? changesBetween(from.value.paper, to.value.paper) : []))
  /** What each change comes to, by the block it stands at; of a clause that came or went what it says. */
  const notes = computed(() => new Map(changes.value.flatMap(({ block, effect, kind, places: [place] }): [string, string][] => {
    if (effect !== null) return [[block, words.value.effect(effect)]]
    return kind === 'changed' || place === undefined ? [] : [[block, begin(place.before || place.after)]]
  })))
  /** Clauses that went. The page keeps their number with "Left out" beside it: that is no other wording of them. */
  const gone = computed(() => new Set(changes.value.filter(({ kind }) => kind === 'removed').map(({ id: clause }) => clause)))
  const blocksOf = (version: ShownVersion | undefined): DiffBlock[] | null => (version?.paper
    ? textOf(version.paper).filter(({ id: block }) => version === from.value || !gone.value.has(block)).map(({ id: block, text, heading, label }) => ({ id: block, text, heading, note: notes.value.get(block), ...(heading ? { title: text } : label === undefined ? {} : { title: label }) }))
    : null)
  return {
    read, data, from, to, before: computed(() => blocksOf(from.value)), after: computed(() => blocksOf(to.value)),
    choose: (side, version) => write({ from: String(from.value!.number), to: String(to.value!.number), [side]: String(version) }),
  }
}
