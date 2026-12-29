<script setup lang="ts" generic="Node extends TreeNode">
// One node of a Tree: how deep it is, what opens it, its name, its count, its columns, its own controls.
import { computed, onBeforeUnmount, onMounted, onUpdated, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Icon from '../Icon/Icon.vue'
import Tooltip from '../Tooltip/Tooltip.vue'
import { useChanged } from '../changed'
import { park } from '../rows'
import { onSight } from './sight'
import type { NodeRow, TreeColumn, TreeNode } from './tree'

const props = defineProps<{
  row: NodeRow<Node>
  columns: readonly TreeColumn[]
  current: boolean
  /** The current one is in it, and it is closed. */
  holds: boolean
  /** Tab goes to this one. */
  stop: boolean
  /** Something would land in it. */
  target: boolean
  /** Its name is being typed. */
  naming: boolean
  /** It is one of very many: its own controls come when it is seen. */
  many: boolean
}>()
const emit = defineEmits<{ toggle: [] }>()
const slots = defineSlots<{
  lead?: (scope: { node: Node; open: boolean }) => unknown
  name?: () => unknown
  end?: (scope: { node: Node }) => unknown
  cell?: (scope: { node: Node; column: TreeColumn }) => unknown
}>()
const { locale } = useI18n()

const grid = computed(() => props.columns.length > 0)
/** In a narrow place these go under the name; the last one, the sum, stays at the end. */
const under = computed(() => props.columns.slice(0, -1))
const last = computed(() => props.columns.at(-1))
const count = computed(() => (props.row.node.count === undefined ? undefined : new Intl.NumberFormat(locale.value).format(props.row.node.count)))
const { changed } = useChanged(count)
const icon = computed(() => (props.row.node.icon === 'folder' && props.row.open ? 'folder-open' : props.row.node.icon))

/** A finger on the lock wants to read why, and would be in the folder before it could. A mouse has read it already. */
let finger = false
function onLock(event: MouseEvent): void {
  if (event.type === 'pointerup') finger = (event as PointerEvent).pointerType === 'touch'
  else if (finger) event.stopPropagation()
}
/** With a key held down the browser opens it elsewhere, and here all stays as it is; else the row is chosen, and that goes there. */
function onLink(event: MouseEvent): void {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) event.stopPropagation()
  else event.preventDefault()
}
const end = useTemplateRef<HTMLElement>('end')
const met = ref(!props.many)
let blink: (() => void) | undefined
onMounted(() => {
  park(end.value, props.stop)
  if (!met.value && end.value) blink = onSight(end.value.parentElement!, () => { met.value = true })
})
onBeforeUnmount(() => blink?.())
onUpdated(() => park(end.value, props.stop))
</script>

<template>
  <div class="ui-tree-row" :role="grid ? 'row' : 'treeitem'" :data-row="row.key" :tabindex="stop ? 0 : -1" :aria-label="grid ? undefined : count === undefined ? row.node.label : `${row.node.label}, ${count}`" :aria-level="row.level" :aria-posinset="row.place" :aria-setsize="row.of" :aria-expanded="row.opens ? row.open : undefined" :aria-selected="current" :aria-description="row.node.locked"
    :data-current="current || undefined" :data-holds="holds || undefined" :data-target="target || undefined" :data-naming="naming || undefined" :data-sum="grid && row.node.children ? (row.level === 1 ? 'top' : '') : undefined" :style="{ '--_level': row.level - 1 }">
    <span class="ui-tree-row__main" :role="grid ? 'gridcell' : undefined">
      <span class="ui-tree-row__guides" aria-hidden="true"><i v-for="n in row.level - 1" :key="n" :style="{ '--_n': n - 1 }" /></span>
      <!-- For the pointer; the keys and assistive technology have aria-expanded of the row. -->
      <button v-if="row.opens" type="button" class="ui-tree-row__fold" tabindex="-1" aria-hidden="true" @mousedown.prevent @click.stop="emit('toggle')" @dblclick.stop><Icon name="chevron-right" size="sm" /></button>
      <span v-else class="ui-tree-row__fold" />
      <span v-if="icon || slots.lead" class="ui-tree-row__lead"><slot name="lead" :node="row.node" :open="row.open"><Icon :name="icon!" /></slot></span>
      <slot v-if="naming" name="name" />
      <!-- For the pointer, too: the keys and assistive technology choose the row, which goes to the same place. -->
      <RouterLink v-else-if="row.node.to" v-slot="{ href }" custom :to="row.node.to"><a class="ui-tree-row__label" :href="href" tabindex="-1" :aria-hidden="grid ? undefined : true" draggable="false" @click="onLink">{{ row.node.label }}</a></RouterLink>
      <span v-else class="ui-tree-row__label">{{ row.node.label }}</span>
      <span v-if="row.node.locked && !naming" class="ui-tree-row__lock" @pointerup="onLock" @click="onLock"><Icon name="lock" size="sm" /><Tooltip :text="row.node.locked" kind="label" press="show" /></span>
      <span v-if="count !== undefined && !naming" class="ui-tree-row__count"><span :class="{ 'ui-changed': changed }">{{ count }}</span></span>
    </span>
    <template v-if="grid">
      <span v-if="under.length > 0" class="ui-tree-row__cells" role="none"><span v-for="column in under" :key="column.key" class="ui-tree-row__cell" role="gridcell" :data-align="column.align"><slot name="cell" :node="row.node" :column="column">{{ row.node.cells?.[column.key] }}</slot></span></span>
      <span class="ui-tree-row__cell" role="gridcell" data-last :data-align="last!.align"><slot name="cell" :node="row.node" :column="last!">{{ row.node.cells?.[last!.key] }}</slot></span>
    </template>
    <span v-if="slots.end" ref="end" class="ui-tree-row__end" :role="grid ? 'gridcell' : undefined" @click.stop @dblclick.stop><slot v-if="met || stop" name="end" :node="row.node" /></span>
  </div>
</template>

<style scoped src="./line.css"></style>
<style scoped src="./TreeRow.css"></style>
