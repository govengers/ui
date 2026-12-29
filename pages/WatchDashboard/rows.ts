// Where one goes on in the rows of WatchDashboard when they change under the hand: after a step, after "Show more", and
// from a mark in the strip to the row it speaks of. The same for the list and for the panes.
import { nextTick, watch, type Ref } from 'vue'
// In a project: import type { Need } from '@/api/api'
import type { Need } from '@/fake/api'
import { unread } from '../../ui/steady'

export interface NeedRows {
  /** To the step in the row of this need, as soon as the row is there. */
  goTo: (id: string) => void
  /** The next rows of this group are on their way: the focus goes to the first of them, for the Button that asked may have gone. */
  goOn: (group: Need['group']) => void
  /** The row has just come to where another one was, has another step now, or was handed the focus of one that left: a second press was meant for what stood there. */
  isUnread: (id: string) => boolean
}

export function useNeedRows(root: () => HTMLElement | undefined, rows: Readonly<Ref<readonly Need[]>>): NeedRows {
  const rowOf = (id: string): HTMLElement | null | undefined => root()?.querySelector<HTMLElement>(`:is([data-key="${CSS.escape(id)}"], [data-row="${CSS.escape(id)}"])`)
  /** What is not there yet: a row, or what follows the last one of a group. */
  let sought: string | undefined
  let after: { group: Need['group']; known: ReadonlySet<string> } | undefined
  /** What had the focus when one asked for it. Who has gone on to something else by then stays there. */
  let asked: Element | null = null
  const waits = (): boolean => [asked, document.body, null].includes(document.activeElement)

  function stepIn(id: string, scroll: ScrollLogicalPosition): boolean {
    const row = rowOf(id)
    const step = row?.querySelector<HTMLElement>('[data-action], .ui-button')
    row?.scrollIntoView({ block: scroll })
    step?.focus({ preventScroll: true })
    return step !== undefined && step !== null
  }

  /** When each row came to its place, or to its step. */
  const came = new Map<string, number>()
  /** When the row with the focus left. The focus goes on to a neighbour, and after the last one to the row above, which has moved nowhere. */
  let handed = -Infinity

  watch(rows, (now, before) => {
    if (before.length > 0) now.forEach(({ id, act }, at) => { if (before[at]?.id !== id || before[at].act !== act) came.set(id, performance.now()) })
    // A step that is done makes another need of the same record, in another group. One goes on with the row that followed it, as when
    // a row leaves: what the Button of the one that moved does there is something else.
    const held = document.activeElement?.closest<HTMLElement>('[data-key], [data-row]')
    const at = held && root()?.contains(held) ? before.findIndex(({ id }) => id === (held.dataset['key'] ?? held.dataset['row'])) : -1
    const same = now.find(({ id }) => id === before[at]?.id)
    const next = same && same.act !== before[at]!.act ? (before.slice(at + 1).find(({ id }) => now.some((other) => other.id === id)) ?? now[at])?.id : undefined
    if (at >= 0 && same?.act !== before[at]!.act) handed = performance.now()
    const more = after && now.find(({ id, group }) => group === after!.group && !after!.known.has(id))?.id
    if (more !== undefined) after = undefined
    const still = waits()
    void nextTick(() => {
      if (next !== undefined || (more !== undefined && still)) stepIn((next ?? more)!, 'nearest')
      else if (sought !== undefined && still) stepIn(sought, 'center')
      // The first answer has it or nobody has: later on the focus is taken from nobody.
      sought = undefined
    })
  })
  return {
    isUnread: (id) => performance.now() - Math.max(came.get(id) ?? -Infinity, rowOf(id)?.contains(document.activeElement) ? handed : -Infinity) < unread,
    goTo: (id) => {
      if (stepIn(id, 'center')) return
      sought = id
      asked = document.activeElement
      // It stands in a group that was folded until now.
      void nextTick(() => { if (sought === id && stepIn(id, 'center')) sought = undefined })
    },
    goOn: (group) => { asked = document.activeElement; after = { group, known: new Set(rows.value.map(({ id }) => id)) } },
  }
}
