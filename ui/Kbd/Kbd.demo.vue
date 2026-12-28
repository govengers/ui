<script setup lang="ts">
import { ref } from 'vue'
import Button from '../Button/Button.vue'
import { useShortcuts } from '../shortcuts'
import Kbd from './Kbd.vue'

const sent = ref(0)
const send = () => { sent.value += 1 }
const keys = 'mod+enter'
useShortcuts('Reminder', [{ keys, label: 'Send reminder', run: send }])
</script>

<template>
  <section>
    <h2>Keys in a sentence</h2>
    <div class="text">
      <p>Press <Kbd keys="mod+k" /> and write the number of an invoice, a customer or an amount. <Kbd keys="arrowup" /> and <Kbd keys="arrowdown" /> go through what was found, <Kbd keys="enter" /> opens it.</p>
      <p>In the list, <Kbd keys="j" /> goes down and <Kbd keys="k" /> up. <Kbd keys="g i" /> brings you to the inbox from everywhere, and <Kbd keys="mod+z" /> takes back what you did last.</p>
    </div>
  </section>
  <section>
    <h2>A key beside the action it runs</h2>
    <div class="row">
      <Button variant="primary" :keys="keys" @click="send">Send reminder</Button>
      <span role="status">{{ sent === 0 ? 'Kern & Voss has not been reminded yet.' : sent === 1 ? 'Kern & Voss was reminded once.' : `Kern & Voss was reminded ${sent} times.` }}</span>
    </div>
  </section>
  <section>
    <h2>Keys with a name, and several at once</h2>
    <p class="row"><Kbd v-for="one in (['escape', 'space', 'tab', 'delete', 'home', 'pagedown', 'arrowleft', 'f2', 'alt+arrowright', 'mod+shift+z', '/', '?'] as const)" :key="one" :keys="one" /></p>
  </section>
</template>

<style scoped>
.text { display: grid; gap: var(--ui-space-3); max-width: 38rem; line-height: 1.7; }
.row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); }
</style>
