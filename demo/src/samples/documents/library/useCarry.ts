// Documents taken by hand from the list into a folder of the tree, one or all that are ticked, or into the
// trash. Without a hand the same is "Move to" and its key.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useDrag, type Lift } from '../../../../../ui/drag'
import { pathText } from '../model/folders'
import type { Id } from '../model/types'
import type { FolderRow, ShownDocument } from '../world'
import { trashId } from './address'
import type { Shelf } from './useShelf'

export function useCarry({ rows, selected, folders, shelf, at }: {
  rows: () => readonly ShownDocument[]
  selected: () => readonly Id[]
  folders: () => readonly FolderRow[]
  shelf: Shelf
  /** The folder of the tree under a point. */
  at: (x: number, y: number) => Id | null | undefined
}): { item: (id: Id) => Record<string, unknown>; Words: ReturnType<typeof useDrag<Id>>['Words']; target: ComputedRef<Id | null | undefined>; lift: Readonly<{ value: Lift<Id> | null }> } {
  const { t } = useI18n()
  const drag = useDrag<Id>({
    from: (id) => rows().find((row) => row.id === id)?.folder ?? undefined,
    along: (id) => (selected().includes(id) ? [...selected()] : []),
    at: (x, y) => at(x, y) ?? undefined,
    step: () => undefined,
    drop: ({ ids, spot }) => (spot === trashId ? shelf.trash(ids) : shelf.move(ids, spot)),
    name: (ids) => shelf.about(ids),
    where: (spot) => (spot === trashId ? t('documents.library.trash') : pathText(folders(), spot)),
    ghost: 'label',
  })
  return { item: (id) => drag.item(id), Words: drag.Words, lift: drag.lift, target: computed(() => (drag.lift.value?.moved ? drag.lift.value.spot : undefined)) }
}
