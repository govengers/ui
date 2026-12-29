<script setup lang="ts">
// The props of a piece as fields, made from the table of its card. What is set here goes into the
// example on the stage and into the code beside it.
import { computed, ref } from 'vue'
import Combobox from '../../../../ui/Combobox/Combobox.vue'
import { icons } from '../../../../ui/Icon/icons'
import Input from '../../../../ui/Input/Input.vue'
import Select from '../../../../ui/Select/Select.vue'
import Switch from '../../../../ui/Switch/Switch.vue'
import NumberField from '../../../../ui/NumberField/NumberField.vue'
import SegmentedControl from '../../../../ui/SegmentedControl/SegmentedControl.vue'
import Button from '../../../../ui/Button/Button.vue'
import { phone } from '../screen'
import { camel } from './code'
import type { PageProp, Target } from './types'
import { messages } from '../../../../ui/messages'

const props = defineProps<{ props: readonly PageProp[]; target: Target }>()
const set = defineModel<Record<string, unknown>>({ required: true })
const emit = defineEmits<{ changed: [name: string] }>()

const id = (name: string): string => `set-${name}`
const names = Object.keys(icons).map(value => ({ value, label: value }))

/** What the example itself says, or what is true without it, where that is one of the values. */
function own(prop: PageProp): unknown {
  const attribute = props.target.attributes.find(({ name }) => camel(name) === prop.name)
  if (attribute && !attribute.text.startsWith(':') && !attribute.text.startsWith('v-')) return prop.kind === 'boolean' ? true : attribute.value
  return prop.kind === 'boolean' ? prop.default === 'true' : prop.kind === 'enum' && prop.values?.includes(prop.default ?? '') ? prop.default : undefined
}
/** What the example binds, as it stands in its code: `done` for `:value="done"`. */
const bound = (prop: PageProp): string | undefined => /^:[^=]+="([^]*)"$/.exec(props.target.attributes.find(({ name }) => camel(name) === prop.name)?.text ?? '')?.[1]
/** What an empty field stands for: what the example binds, the default of the card, or the words behind its key (`ui.agent`). */
function usual(prop: PageProp): string {
  if (prop.required && typeof own(prop) === 'string') return String(own(prop))
  const code = bound(prop)
  if (code) return code
  const said = prop.default?.replaceAll('`', '').replace(/^'(.*)'$/, '$1')
  const word = said?.startsWith('ui.') ? said.slice(3).split('.').reduce<unknown>((part, key) => (part as Record<string, unknown> | undefined)?.[key], messages.en.ui) : said
  return typeof word === 'string' && !['', '-'].includes(word) ? word : 'not set'
}
/** A default no value stands for ("the look's") needs a way back to it. */
const open = (prop: PageProp): boolean => prop.kind === 'enum' && own(prop) === undefined
const unset = 'not set'
const valueOf = (prop: PageProp): unknown => (prop.name in set.value ? set.value[prop.name] : own(prop))

function change(prop: PageProp, value: unknown): void {
  const { [prop.name]: _, ...rest } = set.value
  // A text the piece cannot do without: the emptied field shows the one of the example, in the code too.
  const empty = value === '' || value === null || value === unset
  set.value = value === own(prop) || (empty && (prop.required || own(prop) === undefined)) ? rest : { ...rest, [prop.name]: value }
  emit('changed', prop.name)
}
/** All parts are as wide as the longest word; on a phone it breaks sooner. */
const short = (values: readonly { value: string }[]): boolean => values.length <= 4 && values.map(({ value }) => value).join('').length <= 22 && (!phone.value || Math.max(...values.map(({ value }) => value.length)) * values.length < 24)
const shown = computed(() => props.props.map(prop => ({ prop, options: [...(open(prop) ? [unset] : []), ...(prop.values ?? [])].map(value => ({ value, label: value === unset ? bound(prop) ?? unset : value })) })))
/** On a phone the code would be a screen and a half away: the first six, and what is set. */
const whole = ref(false)
const first = 6
const folds = computed(() => phone.value && shown.value.length > first + 2)
/** The button stands where the rest begins, before and after it is pressed: whoever goes on from it is at the first new one. */
const parts = computed(() => (folds.value ? [shown.value.slice(0, first), shown.value.slice(first).filter(({ prop }) => whole.value || prop.name in set.value)] : [shown.value]))
const hidden = computed(() => shown.value.length - parts.value.flat().length)
</script>

<template>
  <div class="controls" role="group" aria-label="Props">
    <template v-for="(part, index) in parts" :key="index">
      <Button v-if="index === 1 && (whole || hidden > 0)" class="rest" variant="ghost" size="sm" :aria-expanded="whole" @click="whole = !whole">{{ whole ? 'Fewer controls' : `${hidden} more ${hidden === 1 ? 'control' : 'controls'}` }}</Button>
      <div v-for="{ prop, options } in part" :key="prop.name" class="control">
        <!-- The whole row turns it. -->
        <Switch v-if="prop.kind === 'boolean'" class="whole" size="sm" label-side="start" :model-value="Boolean(valueOf(prop))" @update:model-value="value => change(prop, value)"><code>{{ prop.name }}</code></Switch>
        <label v-else-if="prop.kind !== 'enum' || !short(options)" :for="id(prop.name)"><code>{{ prop.name }}</code></label>
        <code v-else>{{ prop.name }}</code>
        <SegmentedControl v-if="prop.kind === 'enum' && short(options)" size="sm" :label="prop.name" :options="options" :model-value="String(valueOf(prop) ?? unset)" @update:model-value="value => change(prop, value)" />
        <Select v-else-if="prop.kind === 'enum'" :id="id(prop.name)" size="sm" :name="id(prop.name)" :options="options" :model-value="(valueOf(prop) as string | undefined) ?? unset" @update:model-value="value => change(prop, value)" />
        <Combobox v-else-if="prop.kind === 'icon'" :id="id(prop.name)" size="sm" :name="id(prop.name)" :options="names" placeholder="not set" :model-value="(valueOf(prop) as string | undefined) ?? null" @update:model-value="value => change(prop, value)" />
        <NumberField v-else-if="prop.kind === 'number'" :id="id(prop.name)" size="sm" :name="id(prop.name)" :placeholder="bound(prop) ?? prop.default?.replaceAll('`', '')" :model-value="(valueOf(prop) as number | undefined) ?? null" @update:model-value="value => change(prop, value ?? undefined)" />
        <Input v-else-if="prop.kind !== 'boolean'" :id="id(prop.name)" size="sm" :name="id(prop.name)" :placeholder="usual(prop)" :model-value="String(valueOf(prop) ?? '')" @update:model-value="value => change(prop, value)" />
      </div>
    </template>
  </div>
</template>

<style scoped>
.controls { display: grid; align-content: start; }
.control { display: grid; grid-template-columns: minmax(6.5rem, 2fr) minmax(0, 3fr); align-items: center; gap: var(--ui-space-3); min-height: 2.75rem; padding: 0.3rem var(--ui-space-4); }
:is(.control, .rest) + .control { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.control code { color: var(--ui-ink); font-size: var(--ui-text-sm); overflow-wrap: anywhere; }
.rest { justify-self: start; margin: var(--ui-space-1) var(--ui-space-2); }
.control > .whole { grid-column: 1 / -1; }
.control > :not(code, label, .whole) { justify-self: end; max-width: 100%; }
.control > :is(.ui-input, .ui-select, .ui-combobox) { width: 100%; }
</style>
