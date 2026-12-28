<script setup lang="ts">
// The filing plan as a tree: opened, made, renamed where the name stands, and a place to drop documents.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Menu, { type MenuEntry } from '../../../../../ui/Menu/Menu.vue'
import { errorText } from '../../../../../ui/submit'
import Tree, { type TreeNode } from '../../../../../ui/Tree/Tree.vue'
import type { Id } from '../model/types'
import { useCommand } from '../useCommand'
import { calls } from '../world'
import { folderPlace, trashId } from './address'
import { allId, type Library } from './useLibrary'
import { opened } from './opened'

const props = defineProps<{ library: Library; target?: Id | null | undefined }>()
const emit = defineEmits<{ chosen: [] }>()
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { run } = useCommand()
const tree = useTemplateRef<{ rename: (id: string) => void; add: (parent: string | null) => void; at: (x: number, y: number, ok: (to: string | null) => boolean) => string | null | undefined; show: (id: string) => void }>('tree')

const { read, folders, id, nodes } = props.library
const current = computed({
  get: () => id.value ?? allId,
  set: (to) => { if (to !== null && to !== (id.value ?? allId)) void router.push(folderPlace(to === allId ? null : to, route.query)) },
})
/** Where a new folder goes from here: into the open one, at the top from the entries that are no folders. */
const here = (): Id | null => (id.value === trashId || props.library.folder.value?.locked ? null : id.value)
const folderOf = (each: Id | null): (typeof folders.value)[number] | undefined => folders.value.find((folder) => folder.id === each)

async function create(parent: Id | null, name: string): Promise<Id> {
  let made = ''
  await run({ text: t('documents.library.folderMade', { name }), call: calls.createFolder, params: {}, body: { parent, name }, onFailure: 'throw', answered: (folder) => { made = String(folder['id']) } })
  return made
}
const rename = (folder: Id, name: string): Promise<boolean> => run({ text: t('documents.library.folderRenamed', { name: folderOf(folder)?.name, to: name }), call: calls.renameFolder, params: { id: folder }, body: { name }, onFailure: 'throw' })
const check = (name: string, folder: Id | undefined, parent: Id | null): string | undefined => (folders.value.some((each) => each.parent === (parent ?? null) && each.id !== folder && each.name.toLowerCase() === name.trim().toLowerCase()) ? t('documents.refused.folderTaken', { name }) : undefined)
async function remove(folder: Id): Promise<void> {
  const { name, parent } = folderOf(folder)!
  if (id.value === folder) await router.push(folderPlace(parent, route.query))
  await run({ text: t('documents.library.folderDeleted', { name }), call: calls.deleteFolder, params: { id: folder }, body: undefined })
}
const isFolder = ({ id: node }: TreeNode): boolean => node !== allId && node !== trashId && folderOf(node)?.locked !== true
function menu({ id: node }: TreeNode): MenuEntry[] {
  const empty = folderOf(node)?.count === 0 && !folders.value.some(({ parent }) => parent === node)
  return [
    { label: t('documents.library.newInside'), icon: 'plus', action: 'createFolder', run: () => tree.value?.add(node) },
    { label: t('documents.library.rename'), icon: 'pencil', keys: 'f2', action: 'renameFolder', run: () => tree.value?.rename(node) },
    { label: t('documents.library.deleteFolder'), icon: 'trash', danger: true, action: 'deleteFolder', disabled: !empty, ...(empty ? {} : { hint: t('documents.library.onlyEmpty') }), run: () => void remove(node) },
  ]
}
/** One whose last folder is gone is closed again, or it would say that it is empty while it holds documents. */
watch(folders, (now, was) => {
  const hold = (all: typeof now, id: string): boolean => all.some(({ parent }) => parent === id)
  if (opened.value.some((each) => hold(was, each) && !hold(now, each))) opened.value = opened.value.filter((each) => !hold(was, each) || hold(now, each))
})
defineExpose({
  add: () => void nextTick(() => tree.value?.add(here())),
  /** The folder, or the trash, under a point: where documents would land. */
  at: (x: number, y: number) => tree.value?.at(x, y, (to) => to === trashId || (to !== null && to !== allId && folderOf(to)?.locked !== true)),
})
const again = ref(false)
watch(() => read.data.value, () => { again.value = false })
function retry(): void {
  again.value = true
  read.retry()
}
</script>

<template>
  <Tree ref="tree" v-model="current" v-model:expanded="opened" :label="t('documents.library.folders')" :nodes="nodes" :follow="false" :target="target" :rename="rename" :create="create" :check="check"
    :loading="read.loading.value || again" :error="read.error.value && t('documents.library.failed', { reason: errorText(read.error.value, t) })" @retry="retry" @open="emit('chosen')">
    <template #end="{ node }"><Menu v-if="isFolder(node)" :items="menu(node)" :label="t('documents.library.folderActions', { folder: node.label })" /></template>
  </Tree>
</template>
