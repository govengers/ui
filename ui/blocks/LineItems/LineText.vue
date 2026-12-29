<script setup lang="ts">
// LineText: what a line is about. Free words that wrap, with the articles that match them under the
// field: nothing is taken until somebody points at one, so Enter and Tab keep what was typed. With
// `itemsOnly` it is a Combobox, and only what is in the list can stand there.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Combobox from '../../Combobox/Combobox.vue'
import { useControl } from '../../Field/field'
import { useOptions, type OptionListState } from '../../OptionList/options'
import OptionList from '../../OptionList/OptionList.vue'
import OptionPanel from '../../OptionList/OptionPanel.vue'
import type { ListOption } from '../../listbox'
import { errorText } from '../../submit'
import { useLinesContext } from './context'
import type { Line, LineOption } from './lines'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ line: Line; name?: string | undefined; placeholder?: string | undefined }>()

const { t } = useI18n()
const { settings, offer, put, pick } = useLinesContext()
const { native, box, name: called } = useControl()
const root = ref<HTMLElement | null>(null)

const chosen = computed<ListOption | null>(() => (props.line.item == null ? null : { value: props.line.item, label: props.line.text }))
/** The field shows the hint of the chosen one; what it costs stands on the line already, and may be another price there. */
const options = computed(() => {
  if (offer.search || offer.options === undefined) return undefined
  const at = offer.options.findIndex(({ value }) => value === props.line.item)
  return at < 0 ? offer.options : offer.options.map((option, index) => (index === at ? settings.items![at]! : option))
})
const strict = computed(() => settings.itemsOnly && !props.line.kind)
const looks = computed(() => !props.line.kind && (settings.items !== undefined || settings.search !== undefined))

// ---- Suggestions under free words ----
const pointed = ref(false)
const list = useOptions(offer, {
  values: () => (props.line.item == null ? [] : [props.line.item]),
  take: (option) => {
    list.close()
    pick(props.line.id, option as LineOption)
  },
})
/** The articles could not be read: said once more while the next letters ask again. Words can be written all the same. */
const failed = ref(false)
watch(list.state, (state) => { if (state !== 'loading') failed.value = state === 'failed' })
const listed = computed(() => list.open.value && (list.rows.value.length > 0 || failed.value))
/** What stands in the list, for whoever cannot see it. */
const said = computed(() => (!listed.value ? '' : failed.value ? errorText(list.failure.value, t) : t('ui.resultCount', { n: list.rows.value.length }, list.rows.value.length)))
/** The same list, but no row is the active one before somebody goes to it. */
const shown: OptionListState = {
  ...list,
  active: computed(() => (pointed.value ? list.active.value : -1)),
  activeId: computed(() => (pointed.value ? list.activeId.value : undefined)),
  activate: (index, scroll) => {
    pointed.value = true
    list.activate(index, scroll)
  },
}

function write(event: Event): void {
  const { value } = event.target as HTMLTextAreaElement
  // Other words are another thing: the line is no longer that article.
  put(props.line.id, { text: value, ...(props.line.item == null ? {} : { item: null }) })
  if (!looks.value) return
  pointed.value = false
  if (value.trim() === '' || value.includes('\n')) list.close()
  else list.type(value)
}
function onKeydown(event: KeyboardEvent): void {
  // With Ctrl or Cmd it is the page's: it sends, and takes no article on the way.
  if (!listed.value || event.isComposing || (event.key === 'Enter' && (event.ctrlKey || event.metaKey))) return
  if (event.key === 'Escape') list.keydown(event)
  // Nothing to go to: the keys go through the lines.
  else if (list.rows.value.length === 0) return
  else if (!pointed.value && (event.key === 'ArrowDown' || event.key === 'ArrowUp') && !event.altKey) {
    event.preventDefault()
    shown.activate(event.key === 'ArrowDown' ? 0 : list.rows.value.length - 1)
  } else if (pointed.value) list.keydown(event)
}
</script>

<template>
  <!-- A press on the cell is a press on the field. -->
  <Combobox
    v-if="strict"
    v-bind="$attrs"
    size="sm"
    :name="name"
    :model-value="line.item ?? null"
    :options="options"
    :search="offer.search"
    :selected="chosen"
    :placeholder="placeholder"
    @update:model-value="(value) => value === null && put(line.id, { item: null, text: '' })"
    @select="(option) => pick(line.id, option as LineOption)"
  />
  <div v-else ref="root" class="ui-line-text ui-control" v-bind="box" data-size="sm">
    <textarea
      v-bind="native"
      class="ui-control__native ui-line-text__words"
      rows="1"
      :name="name"
      :value="line.text"
      :placeholder="placeholder"
      autocomplete="off"
      enterkeyhint="next"
      :aria-autocomplete="looks ? 'list' : undefined"
      :aria-haspopup="looks ? 'listbox' : undefined"
      :aria-controls="listed ? `${list.id}-list` : undefined"
      :aria-activedescendant="listed ? shown.activeId.value : undefined"
      @input="write"
      @keydown="onKeydown"
      @blur="list.close()"
    />
    <OptionPanel v-if="looks" :open="listed" :anchor="() => root" :title="called || t('ui.lineItem')" match-width @close="list.close()" @gone="list.gone">
      <OptionList :list="shown" :label="called || t('ui.lineItem')" />
    </OptionPanel>
    <span v-if="looks" class="ui-visually-hidden" role="status">{{ said }}</span>
  </div>
</template>

<style scoped>
.ui-line-text { --_pad: max(0px, calc((var(--ui-control-h-sm) - 1lh) / 2)); display: flex; }
/* As high as its words: one line is as high as the fields beside it, their border included, for a finger. */
.ui-line-text__words { display: block; width: 100%; max-height: calc(8lh + 2 * var(--_pad)); margin: calc(-1 * var(--ui-border-width)) 0; padding-block: var(--_pad); field-sizing: content; resize: none; overflow-wrap: anywhere; }
</style>
