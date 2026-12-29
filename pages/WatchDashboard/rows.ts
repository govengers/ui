// Where one goes on in the rows of WatchDashboard when they change under the hand: after a step, after "Show more", and
// from a mark in the strip to the row it speaks of. The same for the list and for the panes.
import { nextTick, watch, type Ref } from 'vue'
// In a project: import type { Need } from '@/api/api'
import type { Need } from '@/fake/api'

export interface NeedRows {
  /** To the step in the row of this need, as soon as the row is there. */
  goTo: (id: string) => void
  /** The next rows of this group are on their way: the focus goes to the first of them, for the Button that asked may have gone. */
  goOn: (group: Need['group']) => void
}

export function useNeedRows(root: () => HTMLElement | undefined, rows: Readonly<Ref<readonly Need[]>>): NeedRows {
  const rowOf = (id: string): HTMLElement | null | undefined => root()?.querySelector<HTMLElement>(`:is([data-key="${CSS.escape(id)}"], [data-row="${CSS.escape(id)}"])`)
  /** What is not there yet: a row, or what follows the last one of a group. */
  let sought: string | undefined
  let after: { group: Need['group']; known: ReadonlySet<string> } | undefined

  function stepIn(id: string, scroll: ScrollLogicalPosition): boolean {
    const row = rowOf(id)
    const step = row?.querySelector<HTMLElement>('[data-action], .ui-button')
    row?.scrollIntoView({ block: scroll })
    step?.focus({ preventScroll: true })
    return step !== undefined && step !== null
  }

  watch(rows, (now, before) => {
    // A step that is done makes another need of the same record, in another group. One goes on with the row that followed it, as when
    // a row leaves: what the Button of the one that moved does there is something else.
    const held = document.activeElement?.closest<HTMLElement>('[data-key], [data-row]')
    const at = held && root()?.contains(held) ? before.findIndex(({ id }) => id === (held.dataset['key'] ?? held.dataset['row'])) : -1
    const same = now.find(({ id }) => id === before[at]?.id)
    const next = same && same.act !== before[at]!.act ? (before.slice(at + 1).find(({ id }) => now.some((other) => other.id === id)) ?? now[at])?.id : undefined
    const more = after && now.find(({ id, group }) => group === after!.group && !after!.known.has(id))?.id
    if (more !== undefined) after = undefined
    void nextTick(() => {
      if (more !== undefined || next !== undefined) stepIn((more ?? next)!, 'nearest')
      else if (sought !== undefined) stepIn(sought, 'center')
      // The first answer has it or nobody has: later on the focus is taken from nobody.
      sought = undefined
    })
  })
  return {
    goTo: (id) => {
      if (stepIn(id, 'center')) return
      sought = id
      // It stands in a group that was folded until now.
      void nextTick(() => { if (sought === id && stepIn(id, 'center')) sought = undefined })
    },
    goOn: (group) => { after = { group, known: new Set(rows.value.map(({ id }) => id)) } },
  }
}
