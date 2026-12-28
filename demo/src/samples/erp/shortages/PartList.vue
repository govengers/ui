<script setup lang="ts">
// The parts that run out, grouped by what hangs on them: a customer, the hall, or only an order that
// has to go out in time. Arrows go from part to part and take the open one along.
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRouter } from 'vue-router'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { useWords } from '../words'
import type { ShortageRow } from '../world/reads'

const props = defineProps<{ rows: readonly ShortageRow[]; current: string | undefined; loading: boolean }>()
/** On into the open part, by key. */
const emit = defineEmits<{ enter: [] }>()
const { t } = useI18n()
const router = useRouter()
const words = useWords()
const groups = computed(() => (['late', 'waits', 'soon'] as const).map((group) => ({ group, rows: props.rows.filter((row) => row.group === group) })).filter((each) => each.rows.length > 0))

const missing = (row: ShortageRow): string => t(row.lasts ? 'erp.shortages.from' : 'erp.shortages.on', { quantity: words.value.quantity(row.short, row.unit), day: words.value.day(row.day) })
/** What to know beside it: who waits, or until when to act. */
function weight({ orders, waits, act }: ShortageRow): string {
  if (orders > 0) return t('erp.shortages.orders', { n: orders }, orders)
  if (waits.length > 0) return t('erp.shortages.waits', { order: waits[0]!, n: waits.length }, waits.length)
  return act === null ? '' : t(act.what === 'approve' ? 'erp.shortages.approveBy' : 'erp.shortages.orderBy', { day: words.value.day(act.by) })
}

const root = useTemplateRef<HTMLElement>('root')
const links = (): HTMLElement[] => [...(root.value?.querySelectorAll<HTMLElement>('[data-part]') ?? [])]
function focus(): void {
  const all = links()
  ;(all.find((link) => link.dataset['part'] === props.current) ?? all[0])?.focus()
}
function step(by: 1 | -1): void {
  const all = links()
  const link = all[all.indexOf(document.activeElement as HTMLElement) + by]
  link?.focus()
  if (link !== undefined) void router.replace({ query: { part: link.dataset['part'] } })
}
useShortcuts(() => t('erp.shortages.title'), () => [
  { keys: 'arrowdown', label: t('erp.shortages.keys.down'), repeat: true, run: () => step(1) },
  { keys: 'arrowup', label: t('erp.shortages.keys.up'), repeat: true, run: () => step(-1) },
  { keys: 'arrowright', label: t('erp.shortages.keys.enter'), run: () => emit('enter') },
], { scope: root })
/** Enter on a link opens the part and goes on into it; a mouse stays in the list. */
const pressed = (event: MouseEvent): void => { if (event.detail === 0) setTimeout(() => emit('enter')) }

defineExpose({ focus, isHidden: () => root.value !== null && getComputedStyle(root.value).display === 'none' })
</script>

<template>
  <nav ref="root" class="parts ui-fade-end" :aria-label="t('erp.shortages.list')" :aria-busy="loading || undefined">
    <div v-if="loading" class="waiting"><span v-for="row in 7" :key="row"><Skeleton width="60%" /><Skeleton width="85%" /></span></div>
    <TransitionGroup v-else name="row" @leave="(_, done) => done()">
      <template v-for="{ group, rows: parts } in groups" :key="group">
        <h2>{{ t(`erp.shortages.group.${group}`) }}<span>{{ parts.length }}</span></h2>
        <RouterLink v-for="row in parts" :key="row.item" class="part" :to="{ query: { part: row.item } }" :data-part="row.item" :aria-current="row.item === current || undefined" @click="pressed">
          <strong>{{ row.name }}</strong>
          <span>{{ missing(row) }}</span>
          <span v-if="weight(row)" class="weight" :data-late="row.orders > 0 || undefined">{{ weight(row) }}</span>
        </RouterLink>
      </template>
    </TransitionGroup>
  </nav>
</template>

<style scoped>
.parts { --_pad: var(--ui-page-p); position: relative; overflow: auto; overscroll-behavior: contain; }
h2 { display: flex; justify-content: space-between; padding: var(--ui-space-5) var(--_pad) var(--ui-space-2); font-size: var(--ui-text-sm); }
.part { display: flex; flex-wrap: wrap; justify-content: space-between; column-gap: var(--ui-space-3); padding: var(--ui-space-3) var(--_pad); border-block-start: var(--ui-border-width) solid var(--ui-divider); color: var(--ui-ink); font-size: var(--ui-text-sm); text-decoration: none; }
.part strong { flex: 1 0 100%; font-size: var(--ui-text-md); }
.part[aria-current] { background: var(--ui-selected); color: var(--ui-on-selected); }
.weight { color: var(--ui-muted); }
.part[aria-current] .weight { color: inherit; }
.weight[data-late], .part[aria-current] .weight[data-late] { color: var(--ui-danger); font-weight: var(--ui-weight-medium); }
@media (hover: hover) { .part:not([aria-current]):hover { background: var(--ui-surface-2); } }
.part:focus-visible { outline-offset: calc(-1 * var(--ui-space-1)); }

.waiting { display: grid; gap: var(--ui-space-6); padding: var(--ui-space-5) var(--_pad); }
.waiting > span { display: grid; gap: var(--ui-space-2); }

/* A part that is covered goes at once, the others close up. */
.row-move { transition: transform calc(var(--ui-moves) * var(--ui-duration)) var(--ui-ease-out); }
</style>
