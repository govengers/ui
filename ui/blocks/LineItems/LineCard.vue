<script setup lang="ts">
// LineCard: one line where there is no room for columns. At rest it is read: the words, how much at what
// price, and the amount at its end. A press opens its fields under it, one card at a time.
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import Menu from '../../Menu/Menu.vue'
import { useLinesContext } from './context'
import LineCell from './LineCell.vue'
import type { Line, LineErrors, LineField } from './lines'
import LineOff from './LineOff.vue'

const props = defineProps<{
  line: Line
  /** Its place in the array. */
  index: number
  /** What people call it by; words between the lines have none. */
  number?: number | undefined
  amount?: number | null | undefined
  above?: number | undefined
  errors?: LineErrors | undefined
  blank?: boolean | undefined
}>()

const { t } = useI18n()
const { settings, fields, title, money, itemOf, nameOf, howOf, remove, menuOf, opened } = useLinesContext()

const open = computed(() => opened.value === props.line.id)
const rest = computed(() => (props.line.kind || props.blank ? [] : fields.value.slice(1)))
const near = ref(false)
const entries = computed(() => (near.value ? menuOf(props.line.id) : []))

const called = computed(() => nameOf(props.line))
/** All of them, where its name for assistive technology is only the first ones. */
const words = computed(() => props.line.text.trim() || called.value)
const how = computed(() => howOf(props.line, props.above))
const rate = computed(() => (props.line.kind ? undefined : settings.taxes?.find(({ value }) => value === props.line.tax)?.label))
/** Which field it is, for the closed card shows none. */
const wrong = computed(() => {
  const [field, text] = Object.entries(props.errors ?? {})[0] ?? []
  return field && `${title(props.line.kind === 'discount' ? 'discount' : field as LineField)}: ${text}`
})

const main = ref<HTMLButtonElement | null>(null)
function toggle(): void {
  opened.value = open.value ? null : props.line.id
  // The card above closes and this one moves up: it stays in sight.
  void nextTick(() => main.value?.scrollIntoView({ block: 'nearest' }))
}
function done(): void {
  opened.value = null
  void nextTick(() => main.value?.focus())
}
</script>

<template>
  <div class="ui-line-card" role="listitem" v-bind="blank ? {} : itemOf(line.id)" :data-line="line.id" :data-kind="line.kind" :data-blank="blank || undefined" :data-open="open || undefined" @pointerenter="near = true" @focusin="near = true">
    <div v-if="!blank" class="ui-line-card__head">
      <Menu :items="entries" align="start" :label="t('ui.lineMore', { line: called })">
        <template #trigger="{ toggle: toggleMenu, expanded }">
          <button type="button" class="ui-line-card__grip" data-drag-grip v-bind="expanded" :aria-label="t('ui.lineMore', { line: called })" @click="toggleMenu"><Icon name="grip-vertical" size="sm" /></button>
        </template>
      </Menu>
      <button ref="main" type="button" class="ui-line-card__main" :aria-expanded="open" @click="toggle">
        <span class="ui-line-card__words">{{ words }}</span>
        <span v-if="line.kind !== 'text'" class="ui-line-card__amount">{{ amount == null ? '' : money(amount) }}</span>
        <template v-if="!open">
          <span v-if="wrong" class="ui-line-card__wrong"><Icon name="circle-exclamation-point" size="sm" />{{ wrong }}</span>
          <span v-else-if="how" class="ui-line-card__how">{{ how }}</span>
          <span v-if="rate && !wrong" class="ui-line-card__rate">{{ rate }}</span>
        </template>
      </button>
    </div>
    <Icon v-else name="plus" size="sm" class="ui-line-card__plus" />
    <div class="ui-line-card__fields" :hidden="!open && !blank">
      <div class="ui-line-card__text" data-cell="text"><LineCell field="text" :line="line" :index="index" :number="number" :error="errors?.text" :blank="blank" :labelled="!blank" /></div>
      <div v-if="line.kind === 'discount'" class="ui-line-card__text" data-cell="quantity"><LineOff :line="line" :index="index" :error="errors?.discount ?? errors?.price" labelled /></div>
      <div v-for="field in rest" :key="field" :data-cell="field"><LineCell :field="field" :line="line" :index="index" :number="number" :error="errors?.[field]" labelled /></div>
      <div v-if="!blank" class="ui-line-card__acts">
        <Button variant="ghost" @click="remove(line.id)"><template #icon><Icon name="trash" /></template>{{ t('ui.lineDelete') }}</Button>
        <Button @click="done">{{ t('ui.done') }}</Button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ui-line-card { position: relative; width: 100%; border-block-end: var(--ui-border-width) solid var(--ui-table-rule); scroll-margin-block: var(--ui-space-8); }
.ui-line-card[data-blank] { border-block-end: 0; }
.ui-line-card[data-lifted="pointer"] { display: none; }
.ui-line-card__head { display: flex; align-items: stretch; }
.ui-line-card__grip { display: grid; flex: none; place-items: center; align-self: stretch; width: var(--ui-touch-min); padding: 0; background: none; border: 0; color: var(--ui-muted); touch-action: none; cursor: grab; }
.ui-line-card__main { display: grid; flex: 1; grid-template-columns: minmax(0, 1fr) auto; align-items: baseline; gap: 0 var(--ui-space-4); min-width: 0; min-height: 3.5rem; align-content: center; padding: var(--ui-space-2) 0; padding-inline-end: var(--ui-space-3); background: none; border: 0; border-radius: var(--ui-radius-sm); text-align: start; }
.ui-line-card__words { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; overflow-wrap: anywhere; white-space: pre-line; font-weight: var(--ui-weight-medium); }
.ui-line-card__amount { grid-column: 2; font-family: var(--ui-font-figures); font-weight: var(--ui-weight-medium); white-space: nowrap; }
.ui-line-card__how, .ui-line-card__wrong { grid-column: 1; color: var(--ui-muted); }
.ui-line-card__rate { grid-column: 2; color: var(--ui-muted); text-align: end; }
.ui-line-card__wrong { display: flex; align-items: center; gap: var(--ui-space-1); color: var(--ui-danger); }

.ui-line-card__fields { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: var(--ui-space-3); padding: var(--ui-space-1) var(--ui-space-3) var(--ui-space-4); }
.ui-line-card__text, .ui-line-card__acts { grid-column: 1 / -1; }
.ui-line-card__acts { display: flex; justify-content: space-between; margin-block-start: var(--ui-space-1); }
/* Its icon under the edge of the fields. */
.ui-line-card__acts > :first-child { margin-inline-start: calc(-1 * var(--ui-space-3)); }
/* A finger's height, and words stand in the middle of it. */
.ui-line-card [data-cell] { --ui-control-h-sm: var(--ui-control-h); }
.ui-line-card[data-blank] { display: flex; align-items: center; min-height: 3.5rem; }
.ui-line-card[data-blank] > .ui-line-card__fields { flex: 1; padding: 0; padding-inline-end: var(--ui-space-3); }
.ui-line-card__plus { flex: none; width: var(--ui-touch-min); color: var(--ui-muted); }

@media print {
  .ui-line-card[data-blank], .ui-line-card__grip, .ui-line-card__fields { display: none; }
  .ui-line-card__main { padding-inline-start: var(--ui-space-3); }
  .ui-line-card { break-inside: avoid; }
}
</style>
