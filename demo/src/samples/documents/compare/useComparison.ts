// Two versions of a document held against each other: which two is in the address, their texts come as
// parts that keep their name through every version, and what a change comes to is said with it.
import { computed, ref, watch, type ComputedRef, type Ref, type WritableComputedRef } from 'vue'
import { useLive, type LiveRead } from '@/api/vue'
import { textIn, useAddress } from '../../../../../ui/address'
import type { DiffBlock } from '../../../../../ui/blocks/Diff/diff'
import type { Id } from '../model/types'
import { textOf } from '../papers'
import { changesBetween, type Change } from '../rules/compare'
import { useWords } from '../words'
import { live, type DocumentData, type ShownVersion } from '../world'

export interface Comparison {
  read: LiveRead<DocumentData>
  data: ComputedRef<DocumentData | undefined>
  /** The older one of the two, as the address has it. */
  from: ComputedRef<ShownVersion | undefined>
  to: ComputedRef<ShownVersion | undefined>
  choose(side: 'from' | 'to', version: number): void
  /** These two, whichever is the older one. */
  hold(one: number, other: number): void
  /** The number the address asked for and the document does not have, until another pair is chosen. */
  notThere: Ref<number | undefined>
  changes: ComputedRef<Change[]>
  /** The part of the text whose change is looked at: the way back, or a link from the document, leads to it. */
  change: WritableComputedRef<string | undefined>
  /** null: the version has no text. */
  before: ComputedRef<DiffBlock[] | null>
  after: ComputedRef<DiffBlock[] | null>
}

/** All that a clause of a few lines says, for a condition stands in its last sentence as often as in the first; of a longer one the beginning. */
const begin = (text: string): string => (text.length <= 200 ? text : `${text.slice(0, 190).replace(/\s+\S*$/, '')}…`)

export function useComparison(id: () => Id): Comparison {
  const { query, write } = useAddress()
  const words = useWords()
  const read = useLive(live.document, () => ({ id: id() }))
  const data = computed(() => (read.data.value?.document.id === id() ? read.data.value : undefined))
  const numberOf = (side: 'from' | 'to'): number | undefined => Number(textIn(query.value, side)) || undefined
  const versionOf = (wanted: number | undefined): ShownVersion | undefined => data.value?.versions.find(({ number }) => number === wanted)
  const asked = (side: 'from' | 'to'): ShownVersion | undefined => versionOf(numberOf(side))
  const notThere = ref<number>()
  /** The older one of the two first, whichever side it was chosen on. Without a word in the address, or with the same one twice: the one after against the one before it. */
  const pair = computed((): [from: ShownVersion | undefined, to: ShownVersion | undefined] => {
    const versions = data.value?.versions ?? []
    const [one, other = versions[0]] = [asked('from'), asked('to')]
    if (one !== undefined && other !== undefined && one !== other) return one.number < other.number ? [one, other] : [other, one]
    const before = versions.find(({ number }) => number < (other?.number ?? 0))
    // The first of all has none before it: then the one that came next.
    return before === undefined ? [other, versions.filter(({ number }) => number > (other?.number ?? 0)).at(-1) ?? other] : [before, other]
  })
  const from = computed(() => pair.value[0])
  const to = computed(() => pair.value[1])
  function hold(one: number, other: number, more: { change?: undefined } = {}): void {
    write({ from: String(Math.min(one, other)), to: String(Math.max(one, other)), ...more })
  }
  // Which two it is, is said once: a version that comes while they are read does not take the place of the one before the eyes.
  // Also in place of one that is not there, or the next version to come would take its place.
  let held: string | undefined
  watch(pair, ([older, newer]) => {
    if (older === undefined || newer === undefined) return
    const wanted = [numberOf('from'), numberOf('to')].find((number) => number !== undefined && versionOf(number) === undefined)
    const now = `${id()}/${older.number}/${newer.number}`
    if (wanted !== undefined) notThere.value = wanted
    else if (now !== held) notThere.value = undefined
    held = now
    if (older !== newer) hold(older.number, newer.number)
  }, { immediate: true })

  const changes = computed(() => (from.value?.paper && to.value?.paper ? changesBetween(from.value.paper, to.value.paper) : []))
  /** What each change comes to, by the block it stands at; of a clause that came or went what it says. */
  const notes = computed(() => new Map(changes.value.flatMap(({ block, effect, kind, places }): [string, string][] => {
    if (effect !== null) return [[block, words.value.effect(effect)]]
    return kind === 'changed' ? [] : [[block, begin(places.map((place) => place.before || place.after).join(' '))]]
  })))
  /** Clauses that went. The page keeps their number with "Left out" beside it: that is no other wording of them. */
  const gone = computed(() => new Set(changes.value.filter(({ kind }) => kind === 'removed').map(({ id: clause }) => clause)))
  const blocksOf = (version: ShownVersion | undefined): DiffBlock[] | null => (version?.paper
    ? textOf(version.paper).filter(({ id: block }) => version === from.value || !gone.value.has(block)).map(({ id: block, text, heading, label }) => ({ id: block, text, heading, note: notes.value.get(block), ...(heading ? { title: text } : label === undefined ? {} : { title: label }) }))
    : null)
  return {
    read, data, from, to, notThere, changes, before: computed(() => blocksOf(from.value)), after: computed(() => blocksOf(to.value)),
    choose: (side, version) => hold((side === 'from' ? to.value! : from.value!).number, version, { change: undefined }),
    hold: (one, other) => hold(one, other, { change: undefined }),
    change: computed({ get: () => textIn(query.value, 'change'), set: (part) => write({ change: part }) }),
  }
}
