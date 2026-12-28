<script setup lang="ts">
import { nextTick, ref, useTemplateRef } from 'vue'
import Button from '../Button/Button.vue'
import type { ListOption } from '../listbox'
import { useOptions, type OptionValue } from './options'
import OptionList from './OptionList.vue'
import OptionPanel from './OptionPanel.vue'

// What a theatre keeps in its store, for the plan of an evening.
const store: ListOption[] = [
  { value: 'l-04', label: 'Follow spot, 1200 W', hint: '2 of 2', group: 'Light' }, { value: 'l-11', label: 'Fresnel, 650 W', hint: '14 of 18', group: 'Light' }, { value: 'l-19', label: 'Haze machine', hint: '0 of 1', note: 'Back from repair on 12 January', disabled: true, group: 'Light' },
  { value: 's-02', label: 'Handheld microphone', hint: '6 of 8', group: 'Sound' }, { value: 's-07', label: 'Stage monitor', hint: '4 of 4', group: 'Sound' }, { value: 's-08', label: 'Talkback station', hint: '3 of 3', group: 'Sound' },
  { value: 'b-01', label: 'Platform 2 × 1 m', hint: '22 of 30', group: 'Stage' }, { value: 'b-05', label: 'Black drape, 6 m', hint: '9 of 10', group: 'Stage' },
]
const taken = ref<OptionValue[]>(['l-11', 's-02'])
const partly = ref<OptionValue[]>(['b-01'])
const things = useOptions({ options: store }, {
  values: () => taken.value, several: true,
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
const stages = useOptions({ options: states }, { values: () => [state.value], take: ({ value }) => (state.value = value) })
things.show()
stages.show()

// The four answers a list can have instead of rows.
const quiet = { values: () => [], take: () => undefined }
const waiting = useOptions({ search: () => new Promise(() => undefined) }, quiet)
const failing = useOptions({ search: async () => { throw new TypeError('Failed to fetch') } }, quiet)
const empty = useOptions({ options: store }, quiet)
const making = useOptions({ options: store, create: async (text) => ({ value: text, label: text }) }, quiet)
waiting.show()
failing.show()
empty.show()
making.show()
void nextTick(() => {
  empty.type('piano')
  making.type('Piano stool')
})

const open = ref(false)
const button = useTemplateRef<HTMLElement>('button')
const inside = useTemplateRef<InstanceType<typeof OptionList>>('inside')
const place = ref<OptionValue>('left')
const places = useOptions({ options: [{ value: 'left', label: 'Stage left' }, { value: 'centre', label: 'Centre' }, { value: 'right', label: 'Stage right' }, { value: 'house', label: 'In the house', note: 'Between rows 8 and 9' }] }, {
  values: () => [place.value],
  take: ({ value }) => { place.value = value; shut() },
})
function shut() {
  open.value = false
  places.close()
  button.value?.querySelector('button')?.focus()
}
function toggle() {
  if (open.value) return shut()
  places.show()
  open.value = true
}
</script>

<template>
  <section>
    <h2>Ticked from a long list, or one of a few</h2>
    <div class="row">
      <div class="frame" @keydown.esc.stop><OptionList :list="things" label="From the store" keys="search" several :partly="partly" placeholder="Search the store" /></div>
      <div class="frame" @keydown.esc.stop><OptionList :list="stages" label="State of the scene" keys="list" /></div>
    </div>
  </section>
  <section>
    <h2>In a panel that grows from its button</h2>
    <span ref="button" class="from" @keydown.esc="open && shut()">
      <Button aria-haspopup="dialog" :aria-expanded="open" @click="toggle">{{ places.find(place).label }}</Button>
      <OptionPanel :open="open" :anchor="() => button" title="Where it stands" role="dialog" @close="shut" @opened="inside?.focus()" @gone="places.gone"><OptionList ref="inside" :list="places" label="Where it stands" keys="list" /></OptionPanel>
    </span>
  </section>
  <section>
    <h2>On its way, did not come, nothing found, not there yet</h2>
    <div class="row">
      <div class="frame"><OptionList :list="waiting" label="On its way" /></div>
      <div class="frame"><OptionList :list="failing" label="Did not come" /></div>
      <div class="frame"><OptionList :list="empty" label="Nothing found" /></div>
      <div class="frame"><OptionList :list="making" label="Not there yet" /></div>
    </div>
  </section>
</template>

<style scoped>
.row { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(18rem, 100%), 1fr)); align-items: start; gap: var(--ui-space-4); max-width: 60rem; }
.frame { background: var(--ui-raised); border: var(--ui-border-width) solid var(--ui-raised-line); border-radius: var(--ui-radius-card); box-shadow: var(--ui-shadow-md); overflow: hidden; }
.from { display: inline-block; }
</style>
