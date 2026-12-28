<script setup lang="ts">
// The props of a piece as fields, made from the table of its card. What is set here goes into the
// example on the stage and into the code beside it.
import { computed } from 'vue'
import Combobox from '../../../../ui/Combobox/Combobox.vue'
import { icons } from '../../../../ui/Icon/icons'
import Input from '../../../../ui/Input/Input.vue'
import Select from '../../../../ui/Select/Select.vue'
import Switch from '../../../../ui/Switch/Switch.vue'
import NumberField from '../../../../ui/NumberField/NumberField.vue'
import SegmentedControl from '../../../../ui/SegmentedControl/SegmentedControl.vue'
import { camel } from './code'
import type { PageProp, Target } from './types'
import { messages } from '../../../../ui/messages'

const props = defineProps<{ props: readonly PageProp[]; target: Target }>()
const set = defineModel<Record<string, unknown>>({ required: true })
const emit = defineEmits<{ changed: [name: string] }>()

const id = (name: string): string => `set-${name}`
const names = Object.keys(icons).map(value => ({ value, label: value }))

/** What the example itself says, or what is true without it. */
function own(prop: PageProp): unknown {
  const attribute = props.target.attributes.find(({ name }) => camel(name) === prop.name)
  if (attribute && !attribute.text.startsWith(':') && !attribute.text.startsWith('v-')) return prop.kind === 'boolean' ? true : attribute.value
  return prop.kind === 'boolean' ? prop.default === 'true' : prop.kind === 'enum' ? prop.default : undefined
}
/** What an empty field stands for: the default of the card, or the words behind its key (`ui.agent`). */
function usual(prop: PageProp): string {
  const said = prop.default?.replace(/^'(.*)'$/, '$1')
  const word = said?.startsWith('ui.') ? said.slice(3).split('.').reduce<unknown>((part, key) => (part as Record<string, unknown> | undefined)?.[key], messages.en.ui) : said
  return typeof word === 'string' && !['', '-'].includes(word) ? word : 'not set'
}
const valueOf = (prop: PageProp): unknown => (prop.name in set.value ? set.value[prop.name] : own(prop))

function change(prop: PageProp, value: unknown): void {
  const { [prop.name]: _, ...rest } = set.value
  set.value = value === own(prop) || ((value === '' || value === null) && own(prop) === undefined) ? rest : { ...rest, [prop.name]: value }
  emit('changed', prop.name)
}
const short = (values: readonly string[]): boolean => values.length <= 4 && values.join('').length <= 22
const shown = computed(() => props.props.map(prop => ({ prop, options: (prop.values ?? []).map(value => ({ value, label: value })) })))
</script>

<template>
  <div class="controls" role="group" aria-label="Props">
    <div v-for="{ prop, options } in shown" :key="prop.name" class="control">
      <!-- The whole row turns it. -->
      <Switch v-if="prop.kind === 'boolean'" class="whole" size="sm" label-side="start" :model-value="Boolean(valueOf(prop))" @update:model-value="value => change(prop, value)"><code>{{ prop.name }}</code></Switch>
      <label v-else-if="prop.kind !== 'enum' || !short(prop.values!)" :for="id(prop.name)"><code>{{ prop.name }}</code></label>
      <code v-else>{{ prop.name }}</code>
      <SegmentedControl v-if="prop.kind === 'enum' && short(prop.values!)" size="sm" :label="prop.name" :options="options" :model-value="String(valueOf(prop))" @update:model-value="value => change(prop, value)" />
      <Select v-else-if="prop.kind === 'enum'" :id="id(prop.name)" size="sm" :name="id(prop.name)" :options="options" placeholder="not set" :model-value="(valueOf(prop) as string | undefined) ?? null" @update:model-value="value => change(prop, value)" />
      <Combobox v-else-if="prop.kind === 'icon'" :id="id(prop.name)" size="sm" :name="id(prop.name)" :options="names" placeholder="not set" :model-value="(valueOf(prop) as string | undefined) ?? null" @update:model-value="value => change(prop, value)" />
      <NumberField v-else-if="prop.kind === 'number'" :id="id(prop.name)" size="sm" :name="id(prop.name)" :placeholder="prop.default" :model-value="(valueOf(prop) as number | undefined) ?? null" @update:model-value="value => change(prop, value ?? undefined)" />
      <Input v-else-if="prop.kind !== 'boolean'" :id="id(prop.name)" size="sm" :name="id(prop.name)" :placeholder="usual(prop)" :model-value="String(valueOf(prop) ?? '')" @update:model-value="value => change(prop, value)" />
    </div>
  </div>
</template>

<style scoped>
.controls { display: grid; align-content: start; }
.control { display: grid; grid-template-columns: minmax(6.5rem, 2fr) minmax(0, 3fr); align-items: center; gap: var(--ui-space-3); min-height: 2.75rem; padding: 0.3rem var(--ui-space-4); }
.control + .control { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.control code { color: var(--ui-ink); font-size: var(--ui-text-sm); overflow-wrap: anywhere; }
.control > .whole { grid-column: 1 / -1; }
.control > :not(code, label, .whole) { justify-self: end; max-width: 100%; }
.control > :is(.ui-input, .ui-select, .ui-combobox) { width: 100%; }
</style>
