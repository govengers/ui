<script setup lang="ts">
import { ref } from 'vue'
import Button from '../../Button/Button.vue'
import Field from '../../Field/Field.vue'
import Icon from '../../Icon/Icon.vue'
import Input from '../../Input/Input.vue'
import Textarea from '../../Textarea/Textarea.vue'
import UpdateHint from './UpdateHint.vue'

// A reload here only takes over the version of the server, so that this page stays.
const running = ref('2.4.1')
const server = ref('2.5.0')
const note = ref('')
const back = ref('2.5.0')
const later = (take: () => void): (() => void) => () => void setTimeout(take, 900)
</script>

<template>
  <section>
    <h2>A new version while somebody writes</h2>
    <div class="scene">
      <div class="bar">
        <strong>Ostermoor Coffee</strong>
        <UpdateHint :version="running" :latest="server" :reload="later(() => (running = server))" />
        <Button variant="ghost" label="Search"><template #icon><Icon name="search" /></template></Button>
        <Button variant="ghost" label="Notifications"><template #icon><Icon name="bell" /></template></Button>
      </div>
      <form class="card" @submit.prevent>
        <Field label="Customer"><Input model-value="Café Lindgrün" name="customer" /></Field>
        <Field label="Delivery note"><Textarea v-model="note" name="note" placeholder="Where the driver finds the door" /></Field>
        <div v-if="running === server"><Button @click="server = server === '2.5.0' ? '2.6.0' : '2.5.0'">Put a new version on the server</Button></div>
      </form>
    </div>
  </section>

  <section>
    <h2>The version before is running again</h2>
    <div class="bar">
      <strong>Ostermoor Coffee</strong>
      <UpdateHint :version="back" latest="2.4.1" :reload="later(() => (back = '2.4.1'))" />
    </div>
  </section>
</template>

<style scoped>
.scene, .bar { width: min(45rem, 90vw); }
.bar { display: flex; align-items: center; gap: var(--ui-space-1); padding: var(--ui-space-2) var(--ui-space-2) var(--ui-space-2) var(--ui-space-4); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-surface); }
.bar > strong { margin-inline-end: auto; }
.card { display: flex; flex-direction: column; gap: var(--ui-space-4); max-width: 24rem; margin-block-start: var(--ui-space-6); }
@media (min-width: 48rem) {
  .scene { min-height: 22rem; }
}
</style>
