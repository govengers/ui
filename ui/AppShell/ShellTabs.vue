<script setup lang="ts">
// ShellTabs: the phone's bar. Up to five areas are tabs; with more, or with something else in the
// column (a list, a footer, a group), the first four and "More", a Sheet that holds all the rest (D92).
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { currentOf, isGroup, itemsOf, keyOf, type NavEntry as Entry, type NavItem } from '../NavList/nav'
import NavEntry from '../NavList/NavEntry.vue'
import NavList from '../NavList/NavList.vue'
import { useTravel } from '../NavList/travel'
import Sheet from '../Sheet/Sheet.vue'

const props = defineProps<{ nav: readonly Entry[] }>()
const slots = defineSlots<{ list?: () => unknown; footer?: () => unknown }>()
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const row = ref<HTMLElement | null>(null)
const open = ref(false)

const areas = computed(() => props.nav.filter((entry): entry is NavItem => !isGroup(entry)))
const more = computed(() => areas.value.length > 5 || areas.value.length < props.nav.length || !!slots.list || !!slots.footer)
const tabs = computed(() => areas.value.slice(0, more.value ? 4 : 5))
const rest = computed(() => props.nav.filter(entry => isGroup(entry) || !tabs.value.includes(entry)))
const current = computed(() => currentOf(itemsOf(props.nav), route, router))
const behind = computed(() => !!current.value && !tabs.value.includes(current.value.item))
/** What waits behind More is said on More. */
const waiting = computed(() => itemsOf(rest.value).reduce((sum, item) => sum + (item.count ?? 0), 0))
useTravel(row, () => current.value && (behind.value ? 'more' : keyOf(current.value.item)))

// Any navigation closes it; so does a tap on the page one is on, which is none.
watch(() => route.fullPath, () => { open.value = false })
function onClick(event: MouseEvent): void {
  if ((event.target as Element).closest('a[href]')) open.value = false
}
</script>

<template>
  <nav class="ui-app-shell__nav ui-shell-tabs" :aria-label="t('ui.mainNav')">
    <ul ref="row" class="ui-shell-tabs__row">
      <li v-for="item in tabs" :key="keyOf(item)" class="ui-shell-tabs__tab">
        <NavEntry :label="item.label" :to="item.to" :icon="item.icon" :count="item.count" :mark="item.mark" :current="item === current?.item ? (current.exact ? 'page' : 'true') : undefined" shape="stack" />
      </li>
      <li v-if="more" class="ui-shell-tabs__tab">
        <NavEntry :label="t('ui.more')" icon="ellipsis" :count="waiting || undefined" :current="behind ? 'true' : undefined" shape="stack" aria-haspopup="dialog" :aria-expanded="open" @click="open = true" />
      </li>
    </ul>
  </nav>
  <Sheet v-if="more" v-model="open" :title="t('ui.more')">
    <div class="ui-shell-tabs__sheet" @click="onClick">
      <NavList v-if="rest.length > 0" :entries="rest" />
      <slot name="list" />
      <div v-if="$slots.footer" class="ui-shell-tabs__footer"><slot name="footer" /></div>
    </div>
  </Sheet>
</template>

<style scoped>
.ui-shell-tabs { display: flex; }
.ui-shell-tabs__row { isolation: isolate; flex: 1; min-width: 0; display: flex; margin: 0; padding: var(--ui-space-1); list-style: none; }
/* Equal shares whatever the names: a long or enlarged one ends in an ellipsis and More stays on the screen. */
.ui-shell-tabs__tab { container-type: inline-size; flex: 1 1 0; min-width: 0; }
/* Enlarged text grows the names as far as a tab has room, not past it. */
.ui-shell-tabs__tab > :deep(*) { font-size: min(var(--ui-text-xs), 19.5cqi); }
.ui-shell-tabs__row { --ui-nav-list-lines: 1; }
.ui-shell-tabs__row :deep(.ui-nav-entry) { min-height: 0; height: 100%; padding: var(--ui-space-1) 0; gap: 0.125rem; }
.ui-shell-tabs__sheet { display: flex; flex-direction: column; gap: var(--ui-space-4); margin-inline: calc(-1 * var(--ui-space-3)); }
.ui-shell-tabs__footer { margin-inline: var(--ui-space-3); padding-block-start: var(--ui-space-3); color: var(--ui-muted); font-size: var(--ui-text-sm); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
</style>
