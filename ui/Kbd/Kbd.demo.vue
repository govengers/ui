<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import { formatCurrency } from '../format'
import { useShortcuts } from '../shortcuts'
import Kbd from './Kbd.vue'

const { locale } = useI18n()
const late = ref([
  { name: 'Kern & Voss', amount: 640, sent: 0 },
  { name: 'Studio Marek', amount: 3568.1, sent: 0 },
  { name: 'Bakery Aldana', amount: 219.9, sent: 0 },
])
const at = ref(0)
const current = computed(() => late.value[at.value]!)
const go = (to: number) => { at.value = Math.min(late.value.length - 1, Math.max(0, to)) }
const send = () => { current.value.sent += 1 }
const times = (sent: number) => (sent === 0 ? 'not reminded' : sent === 1 ? 'reminded once' : `reminded ${sent} times`)
useShortcuts('Reminders', () => [
  { keys: 'j', label: 'Next customer', run: () => go(at.value + 1), repeat: true },
  { keys: 'k', label: 'Previous customer', run: () => go(at.value - 1), repeat: true },
  { keys: 'g t', label: 'The first customer', run: () => go(0) },
  { keys: 'mod+enter', label: 'Send reminder', run: send },
])
</script>

<template>
  <section>
    <h2>Keys in a sentence</h2>
    <p class="text"><Kbd keys="j" /> goes down the list and <Kbd keys="k" /> up, <Kbd keys="g t" /> back to the top. <Kbd keys="mod+enter" /> reminds the customer that is marked.</p>
    <ul class="late">
      <li v-for="(one, index) in late" :key="one.name" :aria-current="index === at || undefined"><span>{{ one.name }}<span class="muted">{{ times(one.sent) }}</span></span><span>{{ formatCurrency(one.amount, locale, 'EUR') }}</span></li>
    </ul>
  </section>
  <section>
    <h2>A key beside the action it runs</h2>
    <Button variant="primary" keys="mod+enter" @click="send">Remind {{ current.name }}</Button>
    <p class="ui-visually-hidden" role="status">{{ current.name }}, {{ times(current.sent) }}</p>
  </section>
  <section>
    <h2>Keys with a name, and several at once</h2>
    <p class="row"><Kbd v-for="one in (['escape', 'space', 'tab', 'delete', 'home', 'pagedown', 'arrowleft', 'f2', 'alt+arrowright', 'mod+shift+z', '/', '?'] as const)" :key="one" :keys="one" /></p>
  </section>
</template>

<style scoped>
.text { max-width: 38rem; line-height: 1.7; }
.late { max-width: 28rem; margin: var(--ui-space-3) 0 0; padding: 0; list-style: none; }
.late li { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-4); padding: var(--ui-space-2) var(--ui-space-3); border-radius: var(--ui-radius-control); }
.late li[aria-current] { background: var(--ui-selected); color: var(--ui-on-selected); }
.late li > :first-child { display: grid; }
.muted { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.late li[aria-current] .muted { color: inherit; }
.row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); }
</style>
