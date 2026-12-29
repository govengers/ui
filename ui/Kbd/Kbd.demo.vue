<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import { formatCurrency } from '../format'
import { useShortcuts, worksNow } from '../shortcuts'
import Kbd from './Kbd.vue'

const { locale } = useI18n()
const late = ref([
  { name: 'Kern & Voss', amount: 640, sent: 0 },
  { name: 'Studio Marek', amount: 3568.1, sent: 0 },
  { name: 'Bakery Aldana', amount: 219.9, sent: 0 },
])
const at = ref(0)
const current = computed(() => late.value[at.value]!)
const list = useTemplateRef<HTMLElement>('list')
/** The mark goes there, and the focus with it where it was in the list. */
async function go(to: number) {
  const inList = list.value?.contains(document.activeElement)
  at.value = Math.min(late.value.length - 1, Math.max(0, to))
  await nextTick()
  if (inList) list.value?.querySelector<HTMLElement>('[aria-current]')?.focus()
}
const send = () => { current.value.sent += 1 }
const times = (sent: number) => (sent === 1 ? 'reminded once' : `reminded ${sent} times`)
useShortcuts('Reminders', () => [
  { keys: ['j', 'arrowdown'], label: 'Next customer', run: () => go(at.value + 1), repeat: true },
  { keys: ['k', 'arrowup'], label: 'Previous customer', run: () => go(at.value - 1), repeat: true },
  { keys: 'g t', label: 'The first customer', run: () => go(0) },
  { keys: 'mod+enter', label: 'Send reminder', run: send },
])
</script>

<template>
  <section>
    <h2>Keys in a sentence</h2>
    <p class="text"><Kbd :keys="worksNow('j') ? 'j' : 'arrowdown'" /> goes down the list and <Kbd :keys="worksNow('k') ? 'k' : 'arrowup'" /> up<template v-if="worksNow('g t')">, <Kbd keys="g t" /> back to the top</template>. <Kbd keys="mod+enter" /> reminds the customer that is marked.</p>
    <ul ref="list" class="late">
      <li v-for="(one, index) in late" :key="one.name"><button type="button" class="one" :aria-current="index === at || undefined" :tabindex="index === at ? 0 : -1" @click="at = index"><span class="name">{{ one.name }}</span><span v-if="one.sent > 0" class="muted">{{ times(one.sent) }}</span><span>{{ formatCurrency(one.amount, locale, 'EUR') }}</span></button></li>
    </ul>
  </section>
  <section>
    <h2>A key beside the action it runs</h2>
    <Button variant="primary" keys="mod+enter" @click="send">Remind {{ current.name }}</Button>
    <p class="ui-visually-hidden" role="status">{{ current.sent > 0 ? `${current.name}, ${times(current.sent)}` : '' }}</p>
  </section>
  <section>
    <h2>Keys with a name, and several at once</h2>
    <p class="row"><Kbd v-for="one in (['escape', 'space', 'tab', 'delete', 'home', 'pagedown', 'arrowleft', 'f2', 'alt+arrowright', 'mod+shift+z', '/', '?'] as const)" :key="one" :keys="one" /></p>
  </section>
</template>

<style scoped>
.text { max-width: 38rem; line-height: 1.7; }
.late { max-width: 28rem; margin: var(--ui-space-3) 0 0; padding: 0; list-style: none; }
.one { display: flex; align-items: center; gap: var(--ui-space-4); width: 100%; min-height: var(--ui-touch-min); padding: var(--ui-space-2) var(--ui-space-3); border: 0; border-radius: var(--ui-radius-control); background: none; text-align: start; }
@media (hover: hover) { .one:hover { background: var(--ui-surface-2); } }
.one[aria-current] { background: var(--ui-selected); color: var(--ui-on-selected); }
.name { flex: 1; }
.muted { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.one[aria-current] .muted { color: inherit; }
.row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); }
</style>
