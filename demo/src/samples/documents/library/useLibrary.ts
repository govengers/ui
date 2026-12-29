// Where one is in the library: the folders with their counts, the one that is open, the way up from it,
// and the filter that brings what is in it.
import { computed, ref, watch, type ComputedRef, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { useLive, type LiveRead } from '@/api/vue'
import type { Crumb } from '../../../../../ui/Breadcrumb/Breadcrumb.vue'
import type { FilterDocument } from '../../../../../ui/blocks/FacetFilter/facets'
import type { TreeNode } from '../../../../../ui/Tree/Tree.vue'
import { pathOf } from '../model/folders'
import type { Id } from '../model/types'
import { live, type FolderRow } from '../world'
import { folderPlace, trashId } from './address'

/** The entry above the folders. */
export const allId = 'all'

export interface Library {
  read: LiveRead<FolderRow[]>
  folders: ComputedRef<FolderRow[]>
  /** null: all documents; else a folder, or the trash. */
  id: Ref<Id | null>
  folder: ComputedRef<FolderRow | undefined>
  trash: ComputedRef<boolean>
  /** The address names a folder that is not there. */
  gone: ComputedRef<boolean>
  /** The address names a folder, and the folders are still to come: nobody knows its name yet. */
  unnamed: ComputedRef<boolean>
  name: ComputedRef<string>
  /** The way up to it. All of it together has the name of the library above it, so that a page without a folder is no other page. */
  trail: ComputedRef<Crumb[]>
  /** How many documents are in it and below; undefined until that is known, or where one may not look. */
  count: ComputedRef<number | undefined>
  /** The folders in it. */
  inside: ComputedRef<FolderRow[]>
  nodes: ComputedRef<TreeNode[]>
  filter: ComputedRef<FilterDocument>
}

export function useLibrary(): Library {
  const { t } = useI18n()
  const route = useRoute()
  const read = useLive(live.folders)
  const counts = useLive(live.counts)
  const folders = computed(() => read.data.value ?? [])

  // On the way to another view the address is that one's already: the folder stays until it is gone.
  const named = (): Id | null => (typeof route.params['folder'] === 'string' && route.params['folder'] !== '' ? route.params['folder'] : null)
  const id = ref(named())
  watch(() => route.fullPath, () => { if (route.name === 'library') id.value = named() }, { flush: 'sync' })

  const folder = computed(() => folders.value.find((each) => each.id === id.value))
  const trash = computed(() => id.value === trashId)
  const nodeOf = (row: FolderRow): TreeNode => ({
    id: row.id, label: row.name, icon: 'folder', to: folderPlace(row.id, route.query), children: folders.value.filter(({ parent }) => parent === row.id).map(nodeOf),
    ...(row.count === null ? {} : { count: row.count }), ...(row.locked ? { locked: t('documents.library.locked') } : {}),
  })
  const tops = computed(() => folders.value.filter(({ parent }) => parent === null))
  const all = computed(() => (read.data.value === undefined ? undefined : tops.value.reduce((sum, { count }) => sum + (count ?? 0), 0)))
  return {
    read, folders, id, folder, trash,
    unnamed: computed(() => read.data.value === undefined && !read.error.value && id.value !== null && !trash.value),
    gone: computed(() => read.data.value !== undefined && id.value !== null && !trash.value && folder.value === undefined),
    name: computed(() => (trash.value ? t('documents.library.trash') : id.value === null ? t('documents.library.all') : folder.value?.name ?? t('documents.library.title'))),
    // Without the folders nobody knows its name: it is called by that of the library then, which is not said twice.
    trail: computed(() => (id.value === null ? [{ label: t('documents.library.title') }] : read.data.value === undefined && !trash.value && read.error.value ? [] : [{ label: t('documents.library.title'), to: folderPlace(null, route.query) }, ...pathOf(folders.value, id.value).slice(0, -1).map((above) => ({ label: above.name, to: folderPlace(above.id, route.query) }))])),
    count: computed(() => (trash.value ? counts.data.value?.trash : id.value === null ? all.value : folder.value?.count ?? undefined)),
    inside: computed(() => (trash.value ? [] : folders.value.filter(({ parent }) => parent === id.value))),
    nodes: computed((): TreeNode[] => (read.data.value === undefined ? [] : [
      { id: allId, label: t('documents.library.all'), icon: 'layers', to: folderPlace(null, route.query), count: all.value ?? 0 },
      ...tops.value.map(nodeOf),
      { id: trashId, label: t('documents.library.trash'), icon: 'trash', to: folderPlace(trashId, route.query), count: counts.data.value?.trash ?? 0 },
    ])),
    filter: computed(() => {
      const locked = folders.value.filter((each) => each.locked).map((each) => each.id)
      return { where: { and: trash.value ? [{ field: 'trashedAt', op: 'isNull', value: false }] : [
        { field: 'trashedAt', op: 'isNull', value: true },
        id.value === null ? { field: 'folder', op: 'isNull', value: false } : { field: 'within', op: 'has', value: id.value },
        ...(locked.length > 0 ? [{ not: { field: 'within', op: 'hasAny', value: locked } }] : []),
      ] } }
    }),
  }
}
