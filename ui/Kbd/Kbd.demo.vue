<script setup lang="ts">
import Button from '../Button/Button.vue'
import { ariaKeys } from '../shortcuts'
import Kbd from './Kbd.vue'
</script>

<template>
  <section>
    <h2>In a sentence</h2>
    <div class="text">
      <p>Press <Kbd keys="mod+k" /> and write the number of an invoice, a customer or an amount. <Kbd keys="arrowup" /> and <Kbd keys="arrowdown" /> go through what was found, <Kbd keys="enter" /> opens it.</p>
      <p>In the list, <Kbd keys="j" /> goes down and <Kbd keys="k" /> up. <Kbd keys="g i" /> brings you to the inbox from everywhere, and <Kbd keys="mod+shift+z" /> does again what you took back.</p>
    </div>
  </section>
  <section>
    <h2>Beside what does the same</h2>
    <div class="row">
      <Button variant="primary" :aria-keyshortcuts="ariaKeys('mod+enter')">Approve <Kbd keys="mod+enter" hint /></Button>
      <Button :aria-keyshortcuts="ariaKeys('r')">Send back <Kbd keys="r" hint /></Button>
      <Button variant="ghost" :aria-keyshortcuts="ariaKeys('l')">Later <Kbd keys="l" hint /></Button>
      <Button variant="danger" :aria-keyshortcuts="ariaKeys('mod+backspace')">Delete draft <Kbd keys="mod+backspace" hint /></Button>
    </div>
  </section>
  <section>
    <h2>Keys with a name</h2>
    <p class="row"><Kbd v-for="keys in (['escape', 'space', 'tab', 'delete', 'home', 'pagedown', 'arrowleft', 'f2', 'alt+arrowright', '/', '?'] as const)" :key="keys" :keys="keys" /></p>
  </section>
</template>

<style scoped>
.text { display: grid; gap: var(--ui-space-3); max-width: 38rem; line-height: var(--ui-leading-prose, 1.7); }
.row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); }
</style>
