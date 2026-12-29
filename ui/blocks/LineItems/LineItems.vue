<script lang="ts">
export type { Line, LineOption, Sums, Tax } from './lines'
export { sumLines } from './lines'
</script>

<script setup lang="ts">
// LineItems: the lines of an invoice, an order or a quote. A table that is written in like a list on
// paper: the last row is always empty and becomes a line with the first letter, amounts and totals follow
// every key. Where there is no room for columns the lines are cards; `readonly`, and on paper, they are a table.
import { computed, getCurrentInstance, nextTick, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { currencyDigits, formatAmount } from '../../amount'
import Button from '../../Button/Button.vue'
import { useChanged } from '../../changed'
import { inOrder, useDrag, withGap } from '../../drag'
import { afterPress } from '../../Field/validity'
import Icon from '../../Icon/Icon.vue'
import type { ListOption } from '../../listbox'
import type { MenuItem } from '../../Menu/menu'
import type { OptionSearch } from '../../OptionList/options'
import { isApple, keyName, useShortcuts } from '../../shortcuts'
import Skeleton from '../../Skeleton/Skeleton.vue'
import { linesKey } from './context'
import LineCard from './LineCard.vue'
import LineRow from './LineRow.vue'
import LineTotals from './LineTotals.vue'
import LinesRead from './LinesRead.vue'
import { isBlank, lacking, lineFields, sumLines, type Line, type LineField, type LineOption, type Tax } from './lines'
import { slideRows } from './slide'
import { useLineEdits } from './useLineEdits'
import { useLineErrors } from './useLineErrors'
import { useLineKeys } from './useLineKeys'
import { wordsOf } from './words'

const props = withDefaults(defineProps<{
  modelValue: readonly Line[]
  /** What these are the lines of: the id of the invoice. With another one no step of the one before counts any more. */
  of?: string | number | undefined
  /** ISO 4217. Amounts are in its smallest unit. */
  currency?: string | undefined
  /** The rates to choose from; without them there is no column and one total. */
  taxes?: readonly Tax[] | undefined
  /** What the tax is called; default "VAT". */
  taxLabel?: string | undefined
  /** Prices hold the tax already. */
  gross?: boolean | undefined
  /** The units to choose from; without them there is no column. */
  units?: readonly ListOption[] | undefined
  /** A column for a discount on a line, in percent. */
  discounts?: boolean | undefined
  /** Decimals of a price, where they are more than those of the currency. */
  digits?: number | undefined
  /** Articles that are offered while somebody writes; one that is picked brings unit, price and tax. Or `search`. */
  items?: readonly LineOption[] | undefined
  search?: OptionSearch | undefined
  /** Only what is in the list can stand on a line. */
  itemsOnly?: boolean | undefined
  /** What else can stand between the lines: buttons under them. */
  extras?: readonly ('text' | 'discount')[] | undefined
  /** What a first line starts with; the next ones go on with unit and tax of the line before. */
  defaults?: Partial<Line> | undefined
  /** What is wrong, by the name of the field: `errors` of useSubmit or useLiveForm. */
  errors?: Readonly<Record<string, string>> | undefined
  /** The start of the names of all fields: `lines.0.price`. */
  name?: string | undefined
  /** What these are the lines of, for assistive technology. */
  label?: string | undefined
  readonly?: boolean | undefined
  /** No box of its own, in a look that frames its tables: in a Card, in a pane. */
  frameless?: boolean | undefined
  loading?: boolean | undefined
}>(), { currency: 'EUR', name: 'lines' })
const emit = defineEmits<{ 'update:modelValue': [lines: Line[]] }>()

const { t, locale } = useI18n()
const root = ref<HTMLElement | null>(null)
const list = ref<HTMLElement | null>(null)

const digits = computed(() => currencyDigits(props.currency))
const money = (cents: number): string => formatAmount(cents, locale.value, digits.value)
const words = computed(() => wordsOf(props, { t, locale: locale.value, digits: props.digits ?? digits.value, least: digits.value }))
const fields = computed(() => lineFields.filter((field) => ({ unit: props.units, tax: props.taxes, discount: props.discounts } as Partial<Record<LineField, unknown>>)[field] || ['text', 'quantity', 'price'].includes(field)))
const names: Record<LineField, string> = { text: 'ui.lineText', quantity: 'ui.lineQuantity', unit: 'ui.lineUnit', price: 'ui.linePrice', discount: 'ui.lineDiscount', tax: 'ui.lineTax' }
const title = (field: LineField): string => (field === 'tax' && props.taxLabel) || t(field === 'text' && props.itemsOnly ? 'ui.lineItem' : names[field])

const sums = computed(() => sumLines(props.modelValue, { taxes: props.taxes, gross: props.gross, finer: Math.max(0, (props.digits ?? digits.value) - digits.value) }))
const places = computed(() => {
  let number = 0
  return new Map(props.modelValue.map((line, index) => [line.id, { index, number: line.kind ? undefined : ++number }] as const))
})

const edits = useLineEdits({
  lines: () => props.modelValue, settings: props, fields: () => fields.value, digits: () => props.digits ?? digits.value, title,
  slide: () => slideRows(list.value), show: (id, field) => keys.show(id, field), say: (text) => (said.value = text), emit: (lines) => emit('update:modelValue', lines),
})
const { next, marks } = edits
const opened = ref<string | null>(null)
/** In rem; of the words the least. A column is wider where its name or what is chosen in it is longer. */
const widths = { text: 10, quantity: 5, unit: 5, price: 6, discount: 4.5, tax: 5 } as const
/** A letter among others, by a digit: "× 1,000 pcs" is 11 letters and as wide as 9.4 digits in the widest look. */
const letter = 0.85
/** The letters of the longest one to choose, up to where it may be cut. */
const letters = (field: LineField): number => Math.min(12, Math.max(0, ...({ unit: props.units, tax: props.taxes } as Partial<Record<LineField, readonly ListOption[]>>)[field]?.map(({ label }) => label.length + 1) ?? []))
const widthOf = (field: LineField): string => {
  const edges = '2 * (var(--ui-space-2) + var(--ui-border-width))'
  const words = [`calc(${title(field).length}ch + ${edges})`, ...(letters(field) > 0 ? [`calc(${(letters(field) * letter).toFixed(1)}ch + ${edges} + var(--ui-space-2) + var(--ui-icon-sm))`] : [])]
  return `max(${[`${widths[field]}rem`, ...words].join(', ')})`
}
/** The same in rem, near enough to tell columns from cards. */
const least = (field: LineField): number => (field === 'text' ? widths.text : Math.max(widths[field], title(field).length * 0.55 + 1.1, letters(field) && letters(field) * letter * 0.55 + 2.6))
const needed = computed(() => fields.value.reduce((sum, field) => sum + least(field) + 0.25, 4.5) + 6.5)
const tooNarrow = (width: number): boolean => width < needed.value * parseFloat(getComputedStyle(document.documentElement).fontSize || '16')
/** Cards. On a phone from the first moment, or the page would be too wide for one. */
const narrow = ref(tooNarrow(window.innerWidth))
/** Heard, not seen: a line on its way, and the total when it has come to rest. */
const said = ref('')
/** The line somebody has just begun, until they leave it: what is missing there is on its way. In any other it is missing. */
const begun = ref<string>()
function onFocusin(event: FocusEvent): void {
  const id = (event.target as Element).closest<HTMLElement>('[data-line]')?.dataset['line']
  if (id !== begun.value) {
    const line = props.modelValue.find((each) => each.id === id)
    begun.value = !line || isBlank(line) ? id : undefined
  }
  keys.onFocusin()
  // The change of the room that waited for the field before this one.
  const place = keys.placeOf(event.target)
  if (place && turnsAt(root.value!.clientWidth)) {
    narrow.value = !narrow.value
    goTo(place.id, place.field)
  }
}
function onFocusout(event: FocusEvent): void {
  // What is missing is said under the total then, and columns may become cards: both move what stands below, and the press on Save lands first.
  if (!root.value?.contains(event.relatedTarget as Node | null)) afterPress(() => {
    if (root.value?.contains(document.activeElement)) return
    begun.value = undefined
    void nextTick(measure)
  })
  keys.onFocusout(event)
}
/** What the total does not hold, but for the line that is being written. */
const missing = computed(() => {
  const { open, untaxed } = sums.value
  const waits = props.modelValue.some((line) => line.id === begun.value && lacking(line))
  return { open: open.length - (waits && open.includes(begun.value!) ? 1 : 0), untaxed: untaxed.filter((id) => id !== begun.value).length }
})
const lack = { quantity: 'ui.lineNoQuantity', price: 'ui.lineNoPrice', discount: 'ui.lineNoDiscount' } as const
/** Said where the amount would stand, unless the field says already what is wrong with it. */
function lacks(line: Line): string | undefined {
  const field = lacking(line)
  return field && line.id !== begun.value && !errorsOf.value[line.id]?.[field] ? t(lack[field]) : undefined
}
const keys = useLineKeys(root, edits, { lines: () => props.modelValue, narrow: () => narrow.value, open: (id) => (opened.value = id) })
const { goTo } = keys
/** The pointer is in use. It rests where it is while somebody types, and must light up no row. */
const pointing = ref(false)
function onKeydownFirst(event: KeyboardEvent): void {
  pointing.value = false
  keys.onKeydownFirst(event)
}
function onPaste(event: ClipboardEvent): void {
  pointing.value = false
  void keys.onPaste(event)
}
/** The row after the last line. */
const blank = computed<Line>(() => ({ id: next.value, text: '' }))
// The first letter in it makes it a line: its card goes on under the finger.
watch(next, (_, before) => { if (narrow.value) opened.value = before })

// ---- What is wrong ----
const { errorsOf, forget } = useLineErrors({
  errors: () => props.errors, name: () => props.name, lines: () => props.modelValue, marks,
  first: (id, refused) => { if (narrow.value && !refused(opened.value ?? '')) opened.value = id },
})
/** The browser cannot go into a closed card. */
function onInvalid(event: Event): void {
  const control = event.target as HTMLInputElement
  const first = [...(control.form?.elements ?? [control])].find((each) => each.matches(':invalid:not(fieldset)'))
  if (!narrow.value || control !== first) return
  opened.value = control.closest<HTMLElement>('[data-line]')?.dataset['line'] ?? null
  void nextTick(() => control.focus())
}

// ---- Another place ----
const drag = useDrag<number>({
  ...inOrder(() => props.modelValue.map(({ id }) => id)),
  drop: ({ ids: [id], spot }) => edits.move(id, spot),
  name: ([id = '']) => edits.nameOf(props.modelValue.find((line) => line.id === id) ?? blank.value),
  where: (spot) => t('ui.dragPosition', { n: spot + 1, total: props.modelValue.length }),
})
const drawn = computed(() => withGap(props.modelValue, drag.lift.value, drag.lift.value?.spot, []))
/** All in one list with the empty row, so that it is the same element when it becomes a line and keeps the focus. */
const rows = computed(() => {
  const is = narrow.value ? LineCard : LineRow
  const { amounts, above } = sums.value
  return [
    ...drawn.value.map((entry) => entry.kind === 'gap'
      ? { key: 'gap', is: 'div', of: { class: 'ui-lines__gap', style: { height: `${drag.lift.value?.size.height}px` }, 'aria-hidden': true } }
      : { key: entry.item.id, is, of: { line: entry.item, ...places.value.get(entry.item.id), amount: amounts[entry.item.id], above: above[entry.item.id], errors: errorsOf.value[entry.item.id], lacks: lacks(entry.item) } }),
    { key: next.value, is, of: { line: blank.value, index: props.modelValue.length, blank: true } },
  ]
})
// A copy of a native select shows its first option.
watch(() => drag.lift.value?.ids[0], (id) => {
  if (!id) return
  const [copy, original] = [root.value?.querySelector('[data-drag-ghost]'), root.value?.querySelector(`[data-line="${CSS.escape(id)}"]:not([data-drag-ghost] *)`)]
  copy?.querySelectorAll('select').forEach((select, index) => (select.selectedIndex = original!.querySelectorAll('select')[index]!.selectedIndex))
}, { flush: 'post' })

function step(id: string, by: 1 | -1): void {
  const place = places.value.get(id)
  if (place) edits.move(id, place.index + by)
}
/** By a button. The second click of a double one is on the line that has moved up. */
function remove(id: string, event?: MouseEvent): void {
  if (event?.detail === 2) return
  keys.stepAside(id)
  edits.remove(id)
}
function menuOf(id: string): MenuItem[] {
  const index = places.value.get(id)?.index ?? -1
  const go = (made: string | undefined): void => void (made && goTo(made))
  return [
    { label: t('ui.lineInsert'), icon: 'plus', keys: 'alt+enter', run: () => go(edits.add({}, id)) },
    { label: t('ui.lineDuplicate'), icon: 'copy', keys: 'mod+d', run: () => go(edits.duplicate(id)) },
    { label: t('ui.moveUp'), icon: 'arrow-up', keys: 'alt+arrowup', disabled: index <= 0, run: () => step(id, -1) },
    { label: t('ui.moveDown'), icon: 'arrow-down', keys: 'alt+arrowdown', disabled: index === props.modelValue.length - 1, run: () => step(id, 1) },
    { label: t('ui.lineDelete'), icon: 'trash', keys: 'mod+backspace', danger: true, run: () => remove(id) },
  ]
}
function extra(kind: 'text' | 'discount'): void {
  begun.value = edits.add({ kind })
  goTo(begun.value, kind === 'text' ? 'text' : 'quantity')
}

/** Two of a kind differ in what they cost: the price stands behind the number of an article. */
const priced = (option: LineOption): LineOption => (typeof option.price === 'number' ? { ...option, hint: [option.hint, words.value.cell({ id: '', text: '', price: option.price }, 'price')].filter(Boolean).join('\u2003') } : option)
const pricedItems = computed(() => props.items?.map(priced))
const pricedSearch: OptionSearch = async (text, signal) => {
  const found = await props.search!(text, signal)
  return { ...found, options: (found.options as LineOption[]).map(priced) }
}

provide(linesKey, {
  settings: props, fields, title, money, put, pick, remove, menuOf, opened, nameOf: edits.nameOf,
  howOf: (line, above) => words.value.how(line, above),
  offer: {
    get options() { return pricedItems.value },
    get search() { return props.search && pricedSearch },
  },
  itemOf(id) {
    const { onPointerdown, ...item } = drag.item(id)
    return { ...item, onPointerdown: (event: PointerEvent) => { if ((event.target as Element).closest('[data-drag-grip]')) onPointerdown(event) } }
  },
})
function put(id: string, patch: Partial<Line>): void {
  forget(id, Object.keys(patch))
  edits.put(id, patch)
}
/** What was picked brings its price, so the quantity is next. */
function pick(id: string, option: LineOption): void {
  put(id, {})
  edits.pick(id, option)
  goTo(id, 'quantity')
}

// ---- Room: columns, or cards ----
/** Digits are as wide as a 0, the marks between them narrower. In steps, or every digit would push the columns. */
const longest = computed(() => {
  const most = Math.max(...Object.values(sums.value.amounts).map((amount) => money(amount ?? 0).length), 0)
  return 10 + 3 * Math.max(0, Math.ceil((most - 10) / 3))
})
const columns = computed(() => ({
  ...Object.fromEntries(lineFields.slice(1).map((field) => [`--_${field}`, widthOf(field)])),
  '--_amount': `calc(${longest.value}ch + 2 * var(--ui-space-2))`,
  // The names of the totals begin where the units do, the only column of words near them.
  ...(props.units && !narrow.value && { '--_totals': `calc(${fields.value.slice(fields.value.indexOf('unit')).map((field) => `var(--_${field}) + var(--_gap)`).join(' + ')} + var(--_amount))` }),
  '--_columns': ['var(--_side)', ...fields.value.map((field) => (field === 'text' ? 'minmax(0, 1fr)' : `var(--_${field})`)), 'var(--_amount)', 'var(--_side)'].join(' '),
}))
const turnsAt = (width: number): boolean => width > 0 && tooNarrow(width) !== narrow.value
/** A field in a card is another one than in a column, and "1.2*" would go with it: somebody who is in one leaves it first. */
function measure(): void {
  if (root.value && turnsAt(root.value.clientWidth) && !(root.value.contains(document.activeElement) && keys.placeOf(document.activeElement))) narrow.value = !narrow.value
}
watch(root, (element, _, clean) => {
  if (!element) return
  measure()
  const observer = new ResizeObserver(measure)
  observer.observe(element)
  clean(() => observer.disconnect())
}, { flush: 'post' })
watch(needed, measure)

// ---- On paper ----
const printing = ref(false)
const instance = getCurrentInstance()
function turn({ type }: Event): void {
  printing.value = type === 'beforeprint'
  // At once: under a button that calls `print()` the page is taken before Vue would draw again.
  instance?.update()
}
const turns = ['beforeprint', 'afterprint'] as const
onMounted(() => turns.forEach((type) => window.addEventListener(type, turn)))
onBeforeUnmount(() => turns.forEach((type) => window.removeEventListener(type, turn)))
const read = computed(() => ({
  lines: props.modelValue, sums: sums.value, fields: fields.value, places: places.value, title, money, words: words.value,
  currency: props.currency, taxed: props.taxes !== undefined, gross: props.gross, taxLabel: props.taxLabel, label: props.label, frameless: props.frameless, loading: props.loading,
}))

// ---- What is heard ----
const { changed } = useChanged(() => sums.value.total)
let pause: ReturnType<typeof setTimeout> | undefined
watch([() => sums.value.total, () => missing.value.open, () => missing.value.untaxed], () => {
  clearTimeout(pause)
  pause = setTimeout(() => {
    const { open, untaxed } = missing.value
    said.value = [`${t('ui.linesTotal')} ${money(sums.value.total)} ${props.currency}`, open > 0 && t('ui.linesOpen', { n: open }, open), untaxed > 0 && t('ui.linesUntaxed', { n: untaxed, tax: title('tax') }, untaxed)].filter(Boolean).join('. ')
  }, 1000)
})
onBeforeUnmount(() => clearTimeout(pause))
const help = computed(() => t('ui.linesHelp', { remove: `${isApple() ? 'Cmd' : t('ui.keyCtrl')} ${keyName('backspace', t)}` }))
// On a button in a line; in a field the lines hear them themselves, where Backspace means the word.
useShortcuts(() => props.label ?? t('ui.lines'), () => (props.readonly ? [] : menuOf('').map(({ label, keys: pressed }, index) => ({
  label, keys: pressed!, run: (event: KeyboardEvent) => {
    const id = (event.target as Element).closest<HTMLElement>('[data-line]')?.dataset['line']
    if (id !== undefined && places.value.has(id)) menuOf(id)[index]!.run!()
  },
}))), { scope: root })
</script>

<template>
  <LinesRead v-if="readonly" v-bind="read" />
  <div v-else ref="root" class="ui-lines" role="group" tabindex="-1" :aria-label="label ?? t('ui.lines')" :data-field="name" :data-narrow="narrow || undefined" :data-frameless="frameless || undefined" :data-pointing="(pointing && !drag.lift.value) || undefined" :style="columns" :aria-busy="loading || undefined"
    @pointermove.passive="pointing = true" @focusin="onFocusin" @focusout="onFocusout" @keydown="keys.onKeydown" @keydown.capture="onKeydownFirst" @paste.capture="onPaste" @invalid.capture="onInvalid">
    <div class="ui-lines__table" :role="narrow ? undefined : 'table'" :aria-label="narrow ? undefined : label ?? t('ui.lines')" :aria-description="help">
      <div v-if="!narrow" class="ui-lines__top" role="rowgroup">
        <div class="ui-lines__head" role="row">
          <span role="columnheader"><span class="ui-visually-hidden">{{ t('ui.lineNo') }}</span></span>
          <span v-for="field in fields" :key="field" role="columnheader" :data-field="field">{{ title(field) }}</span>
          <span role="columnheader" data-field="amount">{{ t('ui.lineAmount') }}</span>
          <span role="columnheader"><span class="ui-visually-hidden">{{ t('ui.lineDelete') }}</span></span>
        </div>
      </div>
      <div v-if="loading" class="ui-lines__rows" aria-hidden="true">
        <div v-for="width in ['58%', '42%', '66%']" :key="width" class="ui-lines__waiting"><Skeleton :width="width" /><Skeleton width="4rem" /></div>
      </div>
      <div v-else ref="list" class="ui-lines__rows" :role="narrow ? 'list' : 'rowgroup'">
        <component :is="row.is" v-for="row in rows" :key="row.key" v-bind="row.of" />
      </div>
    </div>
    <div class="ui-lines__foot">
      <div v-if="extras?.length" class="ui-lines__extras">
        <Button v-for="kind in extras" :key="kind" class="ui-lines__extra" size="sm" variant="ghost" @click="extra(kind)"><template #icon><Icon name="plus" /></template>{{ t(kind === 'text' ? 'ui.lineAddText' : 'ui.lineAddDiscount') }}</Button>
      </div>
      <LineTotals v-if="!loading" class="ui-lines__totals" :sums="sums" :money="money" :currency="currency" :taxed="taxes !== undefined" :gross="gross" :tax-label="taxLabel" :changed="changed" v-bind="missing" />
    </div>
    <LinesRead v-if="printing" v-bind="read" class="ui-lines__paper" />
    <drag.Words />
    <span class="ui-visually-hidden" role="status">{{ said }}</span>
  </div>
</template>

<style scoped src="./LineItems.css"></style>
<style>
/* Measured once, in the letters of the lines: `ch` in those of the head is another width, and its columns would stand
   beside the ones below. */
@property --_amount { syntax: "<length>"; inherits: true; initial-value: 0px; }
</style>
