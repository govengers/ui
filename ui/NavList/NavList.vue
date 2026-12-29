<script setup lang="ts">
// NavList: the entries of a navigation, loose or in groups that fold. AppShell draws its areas with
// it; an application uses it for its own list beside them: conversations, folders, projects, the
// sections of a settings page. What is current is read from the address (nav.ts), the mark on it
// travels to the next one (travel.ts).
import { computed, nextTick, onBeforeUpdate, reactive, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Icon from '../Icon/Icon.vue'
import { countText, currentOf, isGroup, isToned, itemsOf, keyOf, type NavEntry as Entry, type NavGroup, type NavItem } from './nav'
import NavEntry from './NavEntry.vue'
import NavFlyout from './NavFlyout.vue'
import NavName from './NavName.vue'
import { useTravel } from './travel'

const props = withDefaults(defineProps<{
  entries: readonly Entry[]
  /** Its name for assistive technology: the list is a landmark of its own then. */
  label?: string | undefined
  /** `sm` for long lists: conversations, folders. */
  size?: 'md' | 'sm' | undefined
  /** `rail` and `tiles` put the name under the icon. */
  shape?: 'list' | 'rail' | 'tiles' | undefined
  /** Remembers in this browser, under this key, which groups are folded. */
  remember?: string | undefined
  /** The current entry, for a list that is not the address: a view, a chosen section. */
  current?: NavItem | null | undefined
  /** Attributes and listeners for the link of an entry: what `useDrag` binds. */
  rowAttrs?: ((item: NavItem) => Record<string, unknown>) | undefined
}>(), { size: 'md', shape: 'list', current: undefined })

defineSlots<{
  /** In place of the icon: an Avatar, a sign of one's own. */
  lead?: (scope: { item: NavItem }) => unknown
  /** In place of the count and the mark. */
  trail?: (scope: { item: NavItem }) => unknown
  /** At the end of a group's heading: a Button that adds to it. */
  groupEnd?: (scope: { group: NavGroup }) => unknown
}>()

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const id = useId()
const root = ref<HTMLElement | null>(null)

const found = computed(() => props.current === undefined
  ? currentOf(itemsOf(props.entries), route, router)
  : props.current ? { item: props.current, exact: true } : undefined)
/** A `current` from outside is the same entry when it has the same key: entries are made anew with every count. */
const isIt = (item: NavItem): boolean => props.current ? keyOf(item) === keyOf(props.current) : item === found.value?.item
const stateOf = (item: NavItem): 'page' | 'true' | undefined => isIt(item) ? (found.value!.exact ? 'page' : 'true') : undefined
// A chosen one that is not in the list yet has no place to be shown at.
useTravel(root, () => itemsOf(props.entries).some(isIt) ? keyOf(found.value!.item) : undefined, () => props.shape)

/** Loose entries that follow one another share a list; a group has its own. On the rail a group whose entries have no icons is one entry. */
interface Part { key: string; group?: NavGroup; items: readonly NavItem[]; flyout?: boolean }
const parts = computed(() => {
  const out: Part[] = []
  for (const entry of props.entries) {
    const last = out.at(-1)
    if (isGroup(entry)) out.push({ key: `group ${keyOf(entry)}`, group: entry, items: entry.items, flyout: props.shape !== 'list' && entry.items.some(item => !item.icon) })
    else if (last && !last.group) last.items = [...last.items, entry]
    else out.push({ key: `loose ${out.length}`, items: [entry] })
  }
  return out
})
const entryShape = computed(() => ({ list: 'row', rail: 'stack', tiles: 'tile' } as const)[props.shape])

// ---- folding ----
const folded = reactive(new Map<string, boolean>(Object.entries(read())))
const isFolded = (group: NavGroup): boolean => props.shape === 'list' && (folded.get(keyOf(group)) ?? group.folded ?? false)
/** Folded away, but never the page one is on, nor something new, nor one that failed or is late. */
const away = (part: Part, item: NavItem): boolean => !!part.group && isFolded(part.group) && !stateOf(item) && !item.unread && !isToned(item)
/** What waits in the entries that are folded away. */
const waiting = (part: Part): number => part.items.reduce((sum, item) => sum + (away(part, item) ? item.count ?? 0 : 0), 0)
const waitingText = (part: Part): string | undefined => waiting(part) ? t('ui.navWaiting', { n: countText(waiting(part)) }) : undefined
/** The group on its way: only then its entries are clipped, or their rings and shadows would be cut. */
const moving = ref<string>()
async function fold(part: Part, event: Event): Promise<void> {
  const list = (event.currentTarget as HTMLElement).closest('.ui-nav-list__group')
  moving.value = part.key
  folded.set(keyOf(part.group!), !isFolded(part.group!))
  write()
  await nextTick()
  await Promise.allSettled((list?.getAnimations?.({ subtree: true }) ?? []).map(motion => motion.finished))
  if (moving.value === part.key) moving.value = undefined
}
// A browser may block the storage: then the groups simply start as they are given.
function read(): Record<string, boolean> {
  try {
    const kept: unknown = props.remember ? JSON.parse(localStorage.getItem(props.remember) ?? 'null') : null
    return kept && typeof kept === 'object' ? kept as Record<string, boolean> : {}
  } catch { return {} }
}
function write(): void {
  try { if (props.remember) localStorage.setItem(props.remember, JSON.stringify(Object.fromEntries(folded))) } catch { /* as above */ }
}

/** Headings and entries that are in sight. */
const stopsOf = (): HTMLElement[] => [...root.value?.querySelectorAll<HTMLElement>('.ui-nav-list__head, .ui-nav-entry') ?? []].filter(stop => !stop.closest('[data-away], .ui-list-leave-active') && stop.closest('.ui-nav-list') === root.value)
// An entry that is read elsewhere folds away, one that is deleted goes: whoever stood on it is on the next one, else on the one before.
onBeforeUpdate(() => {
  const held = document.activeElement
  const before = stopsOf()
  const at = before.indexOf(held as HTMLElement)
  if (at < 0) return
  void nextTick(() => {
    const now = new Set(stopsOf())
    if (now.has(held as HTMLElement) || ![held, document.body].includes(document.activeElement)) return
    ;(before.slice(at + 1).find(stop => now.has(stop)) ?? before.slice(0, at).reverse().find(stop => now.has(stop)))?.focus({ preventScroll: true })
  })
})
/** Arrow keys walk the list beside Tab, over folded entries and flyouts alike. */
function onKeydown(event: KeyboardEvent): void {
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key) || event.altKey || event.ctrlKey || event.metaKey) return
  const stops = stopsOf()
  const at = stops.indexOf(event.target as HTMLElement)
  if (at < 0) return
  event.preventDefault()
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? stops.length - 1 : at + (event.key === 'ArrowDown' ? 1 : -1)
  stops[Math.min(Math.max(next, 0), stops.length - 1)]?.focus()
}
</script>

<template>
  <component :is="label ? 'nav' : 'div'" ref="root" class="ui-nav-list" :aria-label="label" :data-shape="shape" :data-size="size" @keydown="onKeydown">
    <template v-for="(part, nth) in parts" :key="part.key">
      <NavFlyout v-if="part.flyout" :label="part.group!.label" :icon="part.group!.icon ?? 'layers'" :entries="part.items" :current="part.items.some(item => stateOf(item))" :shape="entryShape" :at="current" :remember="remember" :row-attrs="rowAttrs">
        <template v-if="$slots.lead" #lead="{ item }"><slot name="lead" :item="item" /></template>
        <template v-if="$slots.trail" #trail="{ item }"><slot name="trail" :item="item" /></template>
        <template v-if="$slots.groupEnd" #end><slot name="groupEnd" :group="part.group!" /></template>
      </NavFlyout>
      <div v-else :class="part.group ? 'ui-nav-list__group' : 'ui-nav-list__loose'" :data-moving="moving === part.key || undefined">
        <div v-if="part.group && shape === 'list'" class="ui-nav-list__title">
          <button type="button" class="ui-nav-list__head" :aria-expanded="!isFolded(part.group)" :aria-controls="`${id}-${nth}`" @click="fold(part, $event)">
            <NavName :text="part.group.label" :more="waitingText(part)" />
            <Icon name="chevron-down" size="sm" class="ui-nav-list__chevron" />
            <span v-if="waiting(part)" class="ui-nav-list__waiting"><span aria-hidden="true">+{{ countText(waiting(part)) }}</span><span class="ui-visually-hidden">{{ waitingText(part) }}</span></span>
          </button>
          <slot name="groupEnd" :group="part.group" />
        </div>
        <TransitionGroup :id="`${id}-${nth}`" tag="ul" name="ui-list" class="ui-nav-list__items" :aria-label="part.group?.label" @before-leave="(row) => row.setAttribute('inert', '')">
          <li v-for="item in part.items" :key="keyOf(item)" class="ui-nav-list__item" :data-away="away(part, item) || undefined">
            <div class="ui-nav-list__cell">
              <NavEntry v-bind="rowAttrs?.(item)" :label="item.label" :to="item.to" :icon="item.icon" :count="item.count" :count-label="item.countLabel" :mark="item.mark" :unread="item.unread" :current="stateOf(item)" :shape="entryShape">
                <template v-if="$slots.lead" #lead><slot name="lead" :item="item" /></template>
                <template v-if="$slots.trail" #trail><slot name="trail" :item="item" /></template>
              </NavEntry>
            </div>
          </li>
        </TransitionGroup>
        <!-- Without a heading it stands under the entries. -->
        <div v-if="part.group && shape !== 'list' && $slots.groupEnd" class="ui-nav-list__end"><slot name="groupEnd" :group="part.group" /></div>
      </div>
    </template>
  </component>
</template>

<style scoped>
.ui-nav-list { isolation: isolate; display: flex; flex-direction: column; gap: var(--ui-space-4); min-width: 0; }
.ui-nav-list[data-size="sm"] { --ui-nav-list-h: var(--ui-control-h-sm); }
.ui-nav-list__items { position: relative; margin: 0; padding: 0; list-style: none; }

/* An entry folds by its row of the grid, so what stands below slides up with it and a fold turned
   round half way turns round where it is. */
.ui-nav-list__item {
  display: grid;
  grid-template: 1fr / minmax(0, 1fr);
  transition: grid-template-rows var(--ui-duration-move) var(--ui-ease), opacity var(--ui-duration-fast) var(--ui-ease-out), visibility var(--ui-duration-move);
}
/* One that joins the list, leaves it or gets another place: the others make room (motion.css, ui-list). */
.ui-nav-list__item.ui-list-move { transition: transform var(--ui-duration-move) var(--ui-ease); }
.ui-nav-list__item.ui-list-enter-active { transition: opacity var(--ui-duration) var(--ui-ease-out), transform var(--ui-duration-move) var(--ui-ease-out); }
.ui-nav-list__item.ui-list-leave-active { inset-inline: 0; transition: opacity var(--ui-duration-fast) var(--ui-ease-out); }
.ui-nav-list__item[data-away] { grid-template-rows: 0fr; opacity: 0; visibility: hidden; }
.ui-nav-list__cell { display: grid; grid-template-columns: minmax(0, 1fr); min-height: 0; }
.ui-nav-list__cell > * { margin-block: 1px; }
.ui-nav-list__item[data-away] > .ui-nav-list__cell, [data-moving] .ui-nav-list__cell { overflow: hidden; }

.ui-nav-list__title { display: flex; align-items: center; gap: var(--ui-space-1); margin-block-end: var(--ui-space-1); }
.ui-nav-list__head {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: var(--ui-space-1);
  min-height: max(1.75rem, var(--ui-nav-list-head-h, 0px));
  padding: 0 var(--ui-nav-list-pad, var(--ui-space-3));
  border: 0;
  border-radius: var(--ui-nav-radius);
  background: none;
  color: var(--ui-nav-list-muted, var(--ui-muted));
  font-size: var(--ui-text-xs);
  font-weight: var(--ui-weight-semibold);
  line-height: var(--ui-leading-tight);
  text-align: start;
}
.ui-nav-list__head:focus-visible { outline: 2px solid var(--ui-nav-list-focus, var(--ui-focus)); outline-offset: -2px; }
@media (hover: hover) { .ui-nav-list__head:hover { color: var(--ui-nav-list-on-hover, var(--ui-ink)); } }
@media (pointer: coarse) { .ui-nav-list__head { --ui-nav-list-head-h: var(--ui-touch-min); } }
.ui-nav-list__chevron { flex: none; transition: rotate var(--ui-duration-move) var(--ui-ease); }
.ui-nav-list__head[aria-expanded="false"] > .ui-nav-list__chevron { rotate: -90deg; }
[dir="rtl"] .ui-nav-list__head[aria-expanded="false"] > .ui-nav-list__chevron { rotate: 90deg; }
/* What waits in those that are folded away: a sum, so it has a plus. */
.ui-nav-list__waiting { flex: none; min-width: 1.25rem; margin-inline-start: auto; padding: 0 0.375rem; border-radius: min(var(--ui-radius-pill), calc(var(--ui-radius-badge) * 999)); background: var(--ui-nav-list-count, var(--ui-surface-2)); color: var(--ui-nav-list-on-count, var(--ui-muted)); line-height: 1.25rem; text-align: center; }
.ui-nav-list__end { display: flex; justify-content: center; }

/* The name under the icon: groups are parted by a line, their heading has no room. */
.ui-nav-list:is([data-shape="rail"], [data-shape="tiles"]) { gap: 0; }
.ui-nav-list:is([data-shape="rail"], [data-shape="tiles"]) > * + .ui-nav-list__group { margin-block-start: var(--ui-space-2); padding-block-start: var(--ui-space-2); border-block-start: var(--ui-border-width) solid var(--ui-nav-list-line, var(--ui-divider)); }
.ui-nav-list[data-shape="tiles"] .ui-nav-list__cell > * { margin-block: 0.125rem; }
</style>
