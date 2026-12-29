<script setup lang="ts">
import { onBeforeUnmount } from 'vue'
import Button from '../../Button/Button.vue'
import Commentary from './Commentary.vue'
import CommentaryDone from './CommentaryDone.vue'
import CommentaryStart from './CommentaryStart.vue'
import { pretend } from './pretend'

// Here a pretended voice; in an application the recorder of the tab is taken by itself.
const speaking = pretend()
void speaking.start({ app: 'Strazze', language: 'en', pictures: false })
const waiting = pretend()
onBeforeUnmount(() => { void speaking.finish(); void waiting.finish() })

const left = pretend().state
left.left = [{ version: 1, id: '2026-12-28-16-05-12', startedAt: '2026-12-28T15:05:12.000Z', seen: 0, app: 'Strazze', browser: '', language: 'en' }]
const denied = pretend().state
denied.trouble = 'denied'
</script>

<template>
  <section>
    <h2>While somebody speaks</h2>
    <div class="page">
      <p>Invoices</p>
      <Button variant="primary" data-action="createInvoice">New invoice</Button>
      <Commentary app="Strazze" preview :recorder="speaking" />
    </div>
  </section>
  <section>
    <h2>Before: it waits at the side</h2>
    <div class="page"><p>Invoices</p><Commentary app="Strazze" preview :recorder="waiting" /></div>
  </section>
  <section>
    <h2>What the panel asks</h2>
    <div class="panels">
      <CommentaryStart :state="waiting.state" />
      <CommentaryStart :state="left" />
      <CommentaryStart :state="denied" />
    </div>
  </section>
  <section>
    <h2>Handed over</h2>
    <div class="panels">
      <CommentaryDone :handed="{ to: 'desk', folder: '.feedback/2026-12-29-14-32-07', text: 'This button up here is much too small for me. And the table there: when I press a row it jumps, that should be smooth.' }" />
      <CommentaryDone :handed="{ to: 'desk', folder: '.feedback/2026-12-29-14-32-07', why: 'no-key' }" />
      <CommentaryDone :handed="{ to: 'file', name: 'commentary-2026-12-29-14-32-07.json' }" />
    </div>
  </section>
</template>

<style scoped>
.page { position: relative; display: grid; align-content: start; justify-items: start; gap: var(--ui-space-3); min-block-size: 24rem; padding: var(--ui-space-5); border: var(--ui-border-width) solid var(--ui-divider); border-radius: var(--ui-radius-card); overflow: clip; }
.page > p { font-size: var(--ui-text-xl); font-weight: var(--ui-weight-semibold); }
.page > :last-child { position: absolute; inset: 0; min-block-size: 0; }
.panels { display: flex; flex-wrap: wrap; align-items: flex-start; gap: var(--ui-space-8); }
.panels > * { inline-size: 20rem; }
</style>
