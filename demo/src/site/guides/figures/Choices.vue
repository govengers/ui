<script setup lang="ts">
// "Which control for a choice" of the guide to forms, with the controls themselves.
import { ref } from 'vue'
import { RouterLink } from 'vue-router'
import Checkbox from '../../../../../ui/Checkbox/Checkbox.vue'
import Combobox from '../../../../../ui/Combobox/Combobox.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import RadioGroup from '../../../../../ui/RadioGroup/RadioGroup.vue'
import Select from '../../../../../ui/Select/Select.vue'
import Switch from '../../../../../ui/Switch/Switch.vue'

const grind = ref<string | number>('whole')
const country = ref<string | number | null>('de')
const customer = ref<string | number | null>(3)
const reference = ref<string | number | null>('Breakfast bar')
const days = ref<string[]>(['tue', 'fri'])
const gift = ref(false)
const notify = ref(true)
const grinds = [{ value: 'whole', label: 'Whole beans' }, { value: 'filter', label: 'For filter' }, { value: 'espresso', label: 'For espresso' }]
const countries = [['at', 'Austria'], ['be', 'Belgium'], ['cz', 'Czechia'], ['dk', 'Denmark'], ['fr', 'France'], ['de', 'Germany'], ['it', 'Italy'], ['nl', 'Netherlands'], ['pl', 'Poland'], ['ch', 'Switzerland']].map(([value, label]) => ({ value: value!, label: label! }))
const customers = [['Bäckerei Lindner', 'Kassel'], ['Café Lindgrün', 'Lübeck'], ['Café Morgenrot', 'Leipzig'], ['Hotel Seeblick', 'Überlingen'], ['Kantine Nordkai', 'Bremen'], ['Klinikum Auental, Cafeteria', 'Fulda'], ['Osteria Quattro Mani', 'Turin'], ['The Quarterdeck', 'Whitby']].map(([label, hint], value) => ({ value, label: label!, hint: hint! }))
const week = [{ value: 'tue', label: 'Tuesday' }, { value: 'fri', label: 'Friday' }, { value: 'sat', label: 'Saturday' }]
</script>

<template>
  <form class="choices" @submit.prevent>
    <div><p>One of up to about five<span><RouterLink to="/ui/RadioGroup">RadioGroup</RouterLink>, with a default selected</span></p><Field group label="Grind"><RadioGroup v-model="grind" name="grind" :options="grinds" /></Field></div>
    <div><p>Several of a few<span><RouterLink to="/ui/Checkbox">Checkbox</RouterLink> group</span></p><Field group label="Deliver on"><Checkbox v-for="day in week" :key="day.value" v-model="days" name="days" :value="day.value" :label="day.label" /></Field></div>
    <div><p>One of about six to fifteen, or long labels<span><RouterLink to="/ui/Select">Select</RouterLink></span></p><Field label="Country"><Select v-model="country" name="country" :options="countries" /></Field></div>
    <div><p>One of more, or a record<span><RouterLink to="/ui/Combobox">Combobox</RouterLink>, type a few letters</span></p><Field label="Customer"><Combobox v-model="customer" name="customer" :options="customers" /></Field></div>
    <div><p>Free text, with suggestions<span><RouterLink to="/ui/Input">Input</RouterLink> with a list</span></p><Field label="Your reference"><Input v-model="reference" name="reference" list="references" /></Field><datalist id="references"><option>Breakfast bar</option><option>Meeting rooms</option><option>Kiosk</option></datalist></div>
    <div><p>On or off, saved with the form<span><RouterLink to="/ui/Checkbox">Checkbox</RouterLink></span></p><Checkbox v-model="gift" name="gift" label="Pack as a gift" /></div>
    <div><p>On or off, at once<span><RouterLink to="/ui/Switch">Switch</RouterLink></span></p><Switch v-model="notify" name="notify" label="Tell the customer when it leaves" /></div>
    <div><p>What a list shows<span><RouterLink to="/ui/blocks/FacetFilter">FacetFilter</RouterLink>, see the <RouterLink to="/patterns/building-a-list-page">list page</RouterLink></span></p></div>
  </form>
</template>

<style scoped>
.choices { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(19rem, 100%), 1fr)); gap: var(--ui-space-8) var(--ui-space-8); }
.choices > div { display: grid; align-content: start; gap: var(--ui-space-3); min-width: 0; }
p span { display: block; color: var(--ui-muted); font-weight: var(--ui-weight-normal); }
p { padding-block-end: var(--ui-space-2); border-block-end: var(--ui-border-width) solid var(--ui-divider); font-weight: var(--ui-weight-semibold); font-size: var(--ui-text-sm); }
</style>
