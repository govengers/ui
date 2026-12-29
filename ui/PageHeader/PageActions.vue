<script lang="ts">
import type { MenuItem } from '../Menu/Menu.vue'


/** Always in the menu: what is asked for, what is dangerous, and what a Button cannot show, more entries behind it or a tick. */
export const staysFolded = (action: PageAction): boolean => !!action.folded || !!action.danger || !!action.items || action.checked !== undefined

/** The one a page is for. What stays in the menu is not it, whatever else it says of itself. */
export const primaryOf = (actions: readonly PageAction[]): PageAction | undefined => actions.find(action => action.primary && !staysFolded(action))

export interface PageAction extends MenuItem {
  /** The one the page is for: it stands at the end and folds last. One at most, and none with `danger`. */
  primary?: boolean | undefined
  /** With `primary`: for now the next step is somewhere else, such as a field that asks for a word. It keeps its place and looks like the others. */
  quiet?: boolean | undefined
  /** The other answer beside the primary one: approve, or send it back. The first in the list. Where the title leaves room for one of the two alone, both stand in a row under it. */
  also?: boolean | undefined
  loading?: boolean | undefined
  /** Always in the menu: seldom used. One with `danger` is there without it. */
  folded?: boolean | undefined
}
</script>

<script setup lang="ts">
// PageActions: the actions of a page in one row. The first ones as Buttons, as many as the header has
// room for, the rest and what is dangerous in one menu, the primary one at the end.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import { controlsIn } from '../focus'
import Menu from '../Menu/Menu.vue'

const props = defineProps<{
  actions: readonly PageAction[]
  /** How many of those beside the primary one have room. */
  count: number
  /** Not even the primary one has room: it is the first one in the menu. */
  tight?: boolean | undefined
  size?: 'sm' | 'md' | undefined
}>()
const { t } = useI18n()

const primary = computed(() => primaryOf(props.actions))
const others = computed(() => props.actions.filter(action => action !== primary.value))
const beside = computed(() => others.value.filter(action => !staysFolded(action)))
const always = computed(() => others.value.filter(action => staysFolded(action) && !action.danger))
const danger = computed(() => others.value.filter(action => action.danger))
const menu = computed<MenuItem[]>(() => {
  const calm = [...props.tight && primary.value ? [primary.value] : [], ...beside.value.slice(props.count), ...always.value]
  return [...calm, ...(calm.length > 0 && danger.value.length > 0 ? [{ label: '-' }] : []), ...danger.value]
    .map(({ primary: _, quiet: __, folded: ___, also: ____, loading, ...item }: PageAction): MenuItem => ({ ...item, disabled: item.disabled || loading }))
})

// An action that is done and gone leaves its place to its neighbour: the second half of a double click is not meant for that one.
let pressed: Element | null = null
function onSecond(event: MouseEvent): void {
  const at = (event.target as Element).closest('[data-fit]')
  if (event.detail < 2 || at === pressed) pressed = at
  else { event.preventDefault(); event.stopPropagation() }
}

// An action that folds while the keyboard is on it hands it to the menu it is in now, and gets it back with its place.
const root = ref<HTMLElement | null>(null)
let folded: HTMLElement | undefined
watch([() => props.count, () => props.tight], () => {
  const held = document.activeElement
  if (!(held instanceof HTMLElement) || !root.value?.contains(held)) return
  const more = root.value.querySelector('[data-fit="more"]')
  if (held.closest('[data-away]')) {
    folded = held
    if (more) controlsIn(more)[0]?.focus({ preventScroll: true })
  } else if (more?.contains(held) && folded?.isConnected && !folded.closest('[data-away]')) folded.focus({ preventScroll: true })
}, { flush: 'post' })
</script>

<template>
  <div ref="root" class="ui-page-actions" @click.capture="onSecond">
    <span v-for="(action, index) in beside" :key="action.label" data-fit="action" :data-away="index >= count || undefined">
      <Button :size="size" :to="action.to" :disabled="action.disabled" :loading="action.loading" :data-action="index < count ? action.action : undefined" @click="action.run?.()">
        <template v-if="action.icon" #icon><Icon :name="action.icon" /></template>{{ action.label }}
      </Button>
    </span>
    <span data-fit="more" :data-away="menu.length === 0 || undefined">
      <Menu :items="menu">
        <template #trigger="{ toggle, expanded }"><Button :size="size" :label="t('ui.actions')" v-bind="expanded" @click="toggle"><template #icon><Icon name="ellipsis" /></template></Button></template>
      </Menu>
    </span>
    <span v-if="primary" class="ui-page-actions__primary" data-fit="primary" :data-away="tight || undefined">
      <Button :variant="primary.quiet ? 'secondary' : 'primary'" :size="size" :to="primary.to" :disabled="primary.disabled" :loading="primary.loading" :data-action="tight ? undefined : primary.action" @click="primary.run?.()">
        <template v-if="primary.icon" #icon><Icon :name="primary.icon" /></template>{{ primary.label }}
      </Button>
    </span>
  </div>
</template>

<style scoped>
.ui-page-actions { position: relative; flex: none; display: flex; align-items: center; gap: var(--ui-space-2); }
/* Out of the row, but still as wide as it is: fit.ts measures it. Said outright, as WebKit squeezes a Button into the width
   that is left of the box: then it seemed to have room, stood there, had none, and so on. */
.ui-page-actions > [data-away] { position: absolute; inset-inline-end: 0; width: max-content; visibility: hidden; }
</style>
