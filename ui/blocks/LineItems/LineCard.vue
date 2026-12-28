<script setup lang="ts">
// LineCard: one line where there is no room for columns. At rest it is read: the words, how much at what
// price, and the amount at its end. A press puts its fields there, one card at a time, and the words stay
// where they are; so does the field of the empty row when its first letter makes it a line.
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import { firstStop } from '../../focus'
import Icon from '../../Icon/Icon.vue'
import Menu from '../../Menu/Menu.vue'
import { useLinesContext } from './context'
import LineCell from './LineCell.vue'
import { isUnplaced, type Line, type LineErrors, type LineField } from './lines'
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
  lacks?: string | undefined
  blank?: boolean | undefined
}>()

const { t } = useI18n()
const { settings, fields, title, money, itemOf, nameOf, howOf, remove, menuOf, opened } = useLinesContext()

const open = computed(() => props.blank || opened.value === props.line.id)
const rest = computed(() => (props.line.kind || props.blank ? [] : fields.value.slice(1)))
const near = ref(false)
const entries = computed(() => (near.value ? menuOf(props.line.id) : []))

const called = computed(() => nameOf(props.line))
/** All of them, where its name for assistive technology is only the first ones. */
const words = computed(() => props.line.text.trim() || called.value)
const how = computed(() => howOf(props.line, props.above))
const sum = computed(() => (props.amount == null ? '' : money(props.amount)))
const rate = computed(() => (props.line.kind ? undefined : settings.taxes?.find(({ value }) => value === props.line.tax)?.label))
/** Which field it is, for the closed card shows none. */
const wrong = computed(() => {
  const [field, text] = Object.entries(props.errors ?? {})[0] ?? (isUnplaced(props.line, props.above) ? ['discount', t('ui.lineDiscountFirst')] : [])
  return field && `${title(props.line.kind === 'discount' ? 'discount' : field as LineField)}: ${text}`
})

const main = ref<HTMLButtonElement | null>(null)
const form = ref<HTMLElement | null>(null)
function show(): void {
  opened.value = props.line.id
  void nextTick(() => {
    // The card above closes and this one moves up: it stays in sight.
    form.value?.scrollIntoView({ block: 'nearest' })
    if (form.value) (firstStop(form.value) ?? form.value).focus({ preventScroll: true })
  })
}
function done(): void {
  opened.value = null
  void nextTick(() => main.value?.focus())
}
</script>

<template>
  <div class="ui-line-card" role="listitem" v-bind="blank ? {} : itemOf(line.id)" :data-line="line.id" :data-kind="line.kind" :data-blank="blank || undefined" :data-open="(open && !blank) || undefined" @pointerenter="near = true" @focusin="near = true">
    <div class="ui-line-card__start">
      <Icon v-if="blank" name="plus" size="sm" />
      <Menu v-else :items="entries" align="start" :label="t('ui.lineMore', { line: called })">
        <template #trigger="{ toggle, expanded }">
          <button type="button" class="ui-line-card__grip" data-drag-grip v-bind="expanded" :aria-label="t('ui.lineMore', { line: called })" @click="toggle"><Icon name="grip-vertical" size="sm" /></button>
        </template>
      </Menu>
    </div>
    <button v-if="!blank" ref="main" type="button" class="ui-line-card__main" data-main aria-expanded="false" :hidden="open" @click="show">
      <span class="ui-line-card__top">
        <span class="ui-line-card__words">{{ words }}</span>
        <span v-if="lacks" class="ui-line-card__lacks">{{ lacks }}</span>
        <bdi v-else-if="line.kind !== 'text'" class="ui-line-card__amount">{{ sum }}</bdi>
      </span>
      <span v-if="wrong" class="ui-line-card__wrong"><Icon name="circle-exclamation-point" size="sm" />{{ wrong }}</span>
      <span v-else-if="how || rate" class="ui-line-card__how"><bdi>{{ how }}</bdi><bdi v-if="rate">{{ rate }}</bdi></span>
    </button>
    <div ref="form" class="ui-line-card__fields" :role="blank ? undefined : 'group'" :aria-label="blank ? undefined : called" tabindex="-1" :hidden="!open">
      <div class="ui-line-card__text" data-cell="text"><LineCell field="text" :line="line" :index="index" :number="number" :error="errors?.text" :blank="blank" placeholder /></div>
      <div v-if="line.kind === 'discount'" class="ui-line-card__more ui-line-card__text" data-cell="quantity"><LineOff :line="line" :index="index" :above="above" :error="errors?.discount ?? errors?.price" labelled /></div>
      <div v-for="field in rest" :key="field" class="ui-line-card__more" :data-cell="field"><LineCell :field="field" :line="line" :index="index" :number="number" :error="errors?.[field]" labelled /></div>
      <p v-if="!blank && line.kind !== 'text'" class="ui-line-card__more ui-line-card__sum"><span>{{ t('ui.lineAmount') }}</span><bdi class="ui-line-card__amount">{{ sum }}</bdi></p>
      <div v-if="!blank" class="ui-line-card__more ui-line-card__acts">
        <Button variant="ghost" @click="remove(line.id)"><template #icon><Icon name="trash" /></template>{{ t('ui.lineDelete') }}</Button>
        <Button @click="done">{{ t('ui.done') }}</Button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ui-line-card { --_row: 3.5rem; position: relative; display: flex; width: 100%; border-block-end: var(--ui-border-width) solid var(--ui-table-rule); scroll-margin-block: var(--ui-space-8); }
.ui-line-card[data-blank] { border-block-end: 0; }
.ui-line-card[data-lifted="pointer"], .ui-line-card > [hidden] { display: none; }
.ui-line-card__start { display: grid; flex: none; place-items: center; width: var(--ui-touch-min); min-height: var(--_row); color: var(--ui-muted); }
/* Beside the words, not in the middle of all fields. */
.ui-line-card[data-open] > .ui-line-card__start { align-self: start; }
.ui-line-card__grip { display: grid; place-items: center; width: var(--ui-touch-min); min-height: var(--_row); padding: 0; background: none; border: 0; color: inherit; touch-action: none; cursor: grab; }

.ui-line-card__main { display: flex; flex: 1; flex-direction: column; justify-content: center; min-width: 0; min-height: var(--_row); padding: var(--ui-space-2) 0; padding-inline-end: var(--ui-space-3); background: none; border: 0; border-radius: var(--ui-radius-sm); text-align: start; }
.ui-line-card__top, .ui-line-card__how, .ui-line-card__sum { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; column-gap: var(--ui-space-4); }
/* With large letters the amount goes under the words sooner than it cuts them into syllables. */
.ui-line-card__words { display: -webkit-box; flex: 1 1 7rem; min-width: 0; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; overflow-wrap: anywhere; white-space: pre-line; font-weight: var(--ui-weight-medium); }
/* Words between the lines head those under them. */
.ui-line-card[data-kind="text"] .ui-line-card__words { font-weight: var(--ui-weight-semibold); }
.ui-line-card__amount { margin-inline-start: auto; font-family: var(--ui-font-figures); font-weight: var(--ui-weight-medium); white-space: nowrap; }
.ui-line-card__lacks { margin-inline-start: auto; color: var(--ui-warning-ink); font-size: var(--ui-text-sm); }
.ui-line-card__how { color: var(--ui-muted); }
.ui-line-card__wrong { display: flex; align-items: center; gap: var(--ui-space-1); color: var(--ui-danger); }

/* Two fields beside each other where they have room, the first of them wider: it may have buttons. */
.ui-line-card__fields { container: ui-line-card / inline-size; display: flex; flex: 1; flex-wrap: wrap; gap: var(--ui-space-3); min-width: 0; padding-block: calc((var(--_row) - var(--ui-control-h)) / 2) var(--ui-space-4); padding-inline-end: var(--ui-space-3); outline: 0; }
.ui-line-card[data-blank] > .ui-line-card__fields { padding-block-end: calc((var(--_row) - var(--ui-control-h)) / 2); }
.ui-line-card__fields > * { flex: 1 1 5rem; min-width: 0; margin: 0; }
.ui-line-card__fields > :is([data-cell="quantity"], [data-cell="price"]) { flex-basis: 8rem; }
/* As wide as its number at least, sooner than one of its buttons is pushed out. */
.ui-line-card__fields > [data-cell="quantity"] { min-width: auto; }
/* A small screen with the largest letters has room for the number or for its buttons. */
@container ui-line-card (max-width: 9em) {
  .ui-line-card__fields :deep(.ui-number__button) { display: none; }
  .ui-line-card__fields :deep(.ui-number) { min-width: 0; }
}
.ui-line-card__fields > :is(.ui-line-card__text, .ui-line-card__sum, .ui-line-card__acts) { flex-basis: 100%; }
.ui-line-card__more { animation: ui-line-card-in var(--ui-duration) var(--ui-ease-out) backwards; }
@keyframes ui-line-card-in { from { opacity: 0; translate: 0 calc(-1 * var(--ui-travel-sm)); } }
.ui-line-card__sum { color: var(--ui-muted); }
.ui-line-card__sum > .ui-line-card__amount { color: var(--ui-ink); }
.ui-line-card__acts { display: flex; flex-wrap: wrap; justify-content: space-between; }
/* Its icon under the edge of the fields. */
.ui-line-card__acts > :first-child { margin-inline-start: calc(-0.4 * var(--ui-control-h) - var(--ui-border-width)); }
/* A finger's height, and words stand in the middle of it. */
.ui-line-card [data-cell] { --ui-control-h-sm: var(--ui-control-h); }
</style>
