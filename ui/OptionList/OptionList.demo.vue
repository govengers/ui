<script setup lang="ts">
import { nextTick, ref, useTemplateRef } from 'vue'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import type { ListOption } from '../listbox'
import { useOptions, type OptionValue } from './options'
import OptionList from './OptionList.vue'
import OptionPanel from './OptionPanel.vue'

// What a theatre keeps in its store, for the plan of an evening.
const store: ListOption[] = [
  { value: 'l-04', label: 'Follow spot, 1200 W', hint: '2 of 2 free', group: 'Light' }, { value: 'l-11', label: 'Fresnel, 650 W', hint: '14 of 18 free', group: 'Light' }, { value: 'l-19', label: 'Haze machine', hint: '0 of 1 free', note: 'Back from repair on 12 January', disabled: true, group: 'Light' },
  { value: 's-02', label: 'Handheld microphone', hint: '6 of 8 free', group: 'Sound' }, { value: 's-07', label: 'Stage monitor', hint: '4 of 4 free', group: 'Sound' }, { value: 's-08', label: 'Talkback station', hint: '3 of 3 free', group: 'Sound' },
  { value: 'b-01', label: 'Platform 2 × 1 m', hint: '22 of 30 free', group: 'Stage' }, { value: 'b-05', label: 'Black drape, 6 m', hint: '9 of 10 free', group: 'Stage' },
]
const taken = ref<OptionValue[]>(['l-11', 's-02'])
const partly = ref<OptionValue[]>(['b-01'])
const things = useOptions({ options: store }, {
  values: () => taken.value, several: true, standing: true,
  take: ({ value }) => {
    taken.value = taken.value.includes(value) ? taken.value.filter((one) => one !== value) : [...taken.value, value]
    partly.value = partly.value.filter((one) => one !== value)
  },
})

const states: ListOption[] = [
  { value: 'idea', label: 'Idea', icon: 'circle' }, { value: 'rehearsed', label: 'In rehearsal', icon: 'circle-dot', tone: 'info' },
  { value: 'ready', label: 'Ready for the evening', icon: 'circle-check', tone: 'success' }, { value: 'off', label: 'Taken off', icon: 'ban', tone: 'danger', note: 'Tickets are paid back.' },
]
const state = ref<OptionValue>('rehearsed')
const stages = useOptions({ options: states }, { values: () => [state.value], standing: true, take: ({ value }) => (state.value = value) })
things.show()
stages.show()

// What a list can have instead of rows. The first answer never comes, the second one with the second try.
const quiet = { values: () => [], take: () => undefined, standing: true }
const waiting = useOptions({ search: () => new Promise(() => undefined) }, quiet)
let tries = 0
const lent = ref<OptionValue[]>([])
const failing = useOptions({ search: async () => {
  if (tries++ === 0) throw new TypeError('Failed to fetch')
  return { options: [{ value: 'h-01', label: 'Hazer, on loan', hint: 'from 9 January' }, { value: 'h-02', label: 'Mirror ball, 50 cm', hint: 'from 14 January' }] }
} }, { values: () => lent.value, standing: true, take: ({ value }) => (lent.value = [value]) })
const found = ref<OptionValue[]>([])
const empty = useOptions({ options: store }, { values: () => found.value, standing: true, take: ({ value }) => (found.value = [value]) })
const own = ref<ListOption[]>([])
const added = ref<OptionValue[]>([])
const making = useOptions({
  get options() { return own.value },
  create: async (text) => {
    const made = { value: text, label: text }
    own.value = [...own.value, made]
    return made
  },
}, { values: () => added.value, standing: true, take: ({ value }) => { added.value = [value]; making.type('') } })
waiting.show()
failing.show()
empty.show()
making.show()
void nextTick(() => {
  empty.type('piano')
  making.type('Piano stool')
})

const button = useTemplateRef<HTMLElement>('button')
const inside = useTemplateRef<InstanceType<typeof OptionList>>('inside')
const place = ref<OptionValue>('left')
const places = useOptions({ options: [{ value: 'left', label: 'Stage left' }, { value: 'centre', label: 'Centre' }, { value: 'right', label: 'Stage right' }, { value: 'house', label: 'In the house', note: 'Between rows 8 and 9' }] }, {
  values: () => [place.value],
  take: ({ value }) => { place.value = value; shut() },
  close: shut,
})
function shut() {
  places.close()
  button.value?.querySelector('button')?.focus()
}
</script>

<template>
  <section>
    <h2>What a scene takes from the store, and how far it is</h2>
    <div class="row">
      <div class="frame"><OptionList :list="things" label="From the store" keys="search" several :partly="partly" placeholder="Search the store" /></div>
      <div class="frame"><OptionList :list="stages" label="State of the scene" keys="list" /></div>
    </div>
  </section>
  <section>
    <h2>Where a platform stands</h2>
    <span ref="button" class="from">
      <Button aria-haspopup="dialog" :aria-expanded="places.open.value" @click="places.open.value ? shut() : places.show()">{{ places.find(place).label }}<template #trailing><Icon name="chevron-down" /></template></Button>
      <OptionPanel :open="places.open.value" :anchor="() => button" title="Where it stands" role="dialog" @close="shut" @opened="inside?.focus()" @gone="places.gone"><OptionList ref="inside" :list="places" label="Where it stands" keys="list" /></OptionPanel>
    </span>
  </section>
  <section>
    <h2>A store that is slow, does not answer, or has no piano</h2>
    <div class="row">
      <div class="frame"><OptionList :list="waiting" label="On its way" /></div>
      <div class="frame"><OptionList :list="failing" label="On loan" keys="list" /></div>
      <div class="frame"><OptionList :list="empty" label="From the store" keys="search" placeholder="Search the store" /></div>
      <div class="frame"><OptionList :list="making" label="Bought for the play" keys="search" placeholder="Name it" /></div>
    </div>
  </section>
</template>

<style scoped>
.row { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(18rem, 100%), 1fr)); align-items: start; gap: var(--ui-space-4); max-width: 42rem; }
.frame { background: var(--ui-raised); border: var(--ui-border-width) solid var(--ui-raised-line); border-radius: var(--ui-radius-card); overflow: hidden; }
.from { display: inline-block; }
</style>
