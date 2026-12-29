<script setup lang="ts">
// NavFlyout: one entry that opens the entries behind it in a panel. For a group where there is no
// room for a list (the rail, a bar), and for the "More" of a bar.
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import Icon from '../Icon/Icon.vue'
import type { IconName } from '../Icon/icons'
import Popover from '../Popover/Popover.vue'
import { leadsAway, waitsIn, type NavEntry as Entry, type NavItem } from './nav'
import NavEntry from './NavEntry.vue'
import NavList from './NavList.vue'

const props = withDefaults(defineProps<{
  label: string
  entries: readonly Entry[]
  icon?: IconName | undefined
  /** The page belongs to one of its entries. */
  current?: boolean | undefined
  shape?: 'row' | 'stack' | 'tile' | undefined
  align?: 'start' | 'end' | undefined
  /** The two of the list it stands in (NavList). */
  at?: NavItem | null | undefined
  remember?: string | undefined
  rowAttrs?: ((item: NavItem) => Record<string, unknown>) | undefined
}>(), { shape: 'row', align: 'start', at: undefined })

defineSlots<{ lead?: (scope: { item: NavItem }) => unknown; trail?: (scope: { item: NavItem }) => unknown; /** At the end of its heading. */ end?: () => unknown }>()

const open = ref(false)
const route = useRoute()
watch(() => route.fullPath, () => { open.value = false })
const inside = computed(() => waitsIn(props.entries))
/** A press on the entry of the page it is on is no navigation: it closes the panel too. */
function onClick(event: MouseEvent): void {
  if (leadsAway(event)) open.value = false
}
</script>

<template>
  <!-- Under a bar it opens below, on the rail beside it, so that the entries under it stay in sight. -->
  <Popover v-model="open" :label="label" :align="align" :placement="shape === 'row' ? 'auto' : 'end'" autofocus>
    <template #trigger="{ toggle, expanded }">
      <NavEntry :label="label" :icon="icon" :count="inside.count" :mark="inside.mark" :unread="inside.unread" :current="current ? 'true' : undefined" :shape="shape" v-bind="expanded" @click="toggle">
        <template v-if="shape === 'row'" #end><Icon name="chevron-down" size="sm" /></template>
      </NavEntry>
    </template>
    <div class="ui-nav-flyout" @click="onClick">
      <div v-if="$slots.end" class="ui-nav-flyout__title"><span>{{ label }}</span><slot name="end" /></div>
      <NavList :entries="entries" :current="at" :remember="remember" :row-attrs="rowAttrs">
        <template v-if="$slots.lead" #lead="{ item }"><slot name="lead" :item="item" /></template>
        <template v-if="$slots.trail" #trail="{ item }"><slot name="trail" :item="item" /></template>
      </NavList>
    </div>
  </Popover>
</template>

<style scoped>
/* Entries lie on the page, here on a panel. */
.ui-nav-flyout { --ui-selected-page: var(--ui-selected); min-width: 14rem; max-width: 20rem; padding: var(--ui-space-2); }
.ui-nav-flyout__title { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-2); padding-inline-start: var(--ui-space-3); color: var(--ui-muted); font-size: var(--ui-text-xs); font-weight: var(--ui-weight-semibold); }
</style>
