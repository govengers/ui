<script setup lang="ts">
import { onMounted, ref, useTemplateRef } from 'vue'
import Badge from '../Badge/Badge.vue'
import Button from '../Button/Button.vue'
import Dialog from '../Dialog/Dialog.vue'
import { useCut } from '../fit'
import Icon from '../Icon/Icon.vue'
import type { IconName } from '../Icon/icons'
import type { Keys } from '../shortcuts'
import Tooltip from './Tooltip.vue'

const tools: { icon: IconName; label: string; keys: Keys }[] = [
  { icon: 'letter-b', label: 'Bold', keys: 'mod+b' },
  { icon: 'italic', label: 'Italic', keys: 'mod+i' },
  { icon: 'link', label: 'Insert link', keys: 'mod+k' },
  { icon: 'code', label: 'Code', keys: 'mod+e' },
]
const rail: { icon: IconName; label: string }[] = [{ icon: 'house', label: 'Overview' }, { icon: 'users', label: 'Customers' }, { icon: 'settings', label: 'Settings' }]
const share = ref(false)
const file = useTemplateRef<HTMLElement>('file')
const cut = useCut(file)
// Shown on load, as Tab would: the picture of this piece has a panel in it.
const invoice = ref<HTMLElement | null>(null)
onMounted(() => [...(invoice.value?.querySelectorAll('button') ?? [])].at(-1)?.focus({ preventScroll: true }))
</script>

<template>
  <section class="first">
    <h2>What a button does beyond its name</h2>
    <div ref="invoice" class="invoice">
      <p class="who"><strong>Invoice 2026-0418</strong> Harbour Books, due 14.01.2027 <Badge tone="warn">Open</Badge></p>
      <div class="row">
        <Tooltip text="A copy with a new number. This invoice stays as it is." keys="d"><Button>Duplicate</Button></Tooltip>
        <Tooltip text="Goes to Harbour Books by email once more. The due date stays as it is." keys="r"><Button variant="primary">Send again</Button></Tooltip>
      </div>
    </div>
  </section>
  <section>
    <h2>The names of icons, with their keys</h2>
    <div class="row toolbar" role="toolbar" aria-label="Formatting">
      <button v-for="tool in tools" :key="tool.icon" type="button" class="tool" :aria-label="tool.label">
        <Icon :name="tool.icon" />
        <Tooltip :text="tool.label" :keys="tool.keys" kind="label" />
      </button>
    </div>
  </section>
  <section>
    <h2>Beside a rail</h2>
    <nav class="rail" aria-label="Areas">
      <button v-for="item in rail" :key="item.icon" type="button" class="tool" :aria-label="item.label">
        <Icon :name="item.icon" />
        <Tooltip :text="item.label" kind="label" placement="end" />
      </button>
    </nav>
  </section>
  <section>
    <h2>The whole of a name that is cut</h2>
    <button type="button" class="file"><Icon name="file-text" /><span ref="file" class="name">Delivery note 2026-1187, Harbour Books, second part.pdf</span><Tooltip v-if="cut" text="Delivery note 2026-1187, Harbour Books, second part.pdf" kind="label" /></button>
  </section>
  <section>
    <h2>In a dialog</h2>
    <Button @click="share = true">Share the list</Button>
    <Dialog v-model="share" size="sm" title="Share the list">
      <p>Three people can open the list of customers.</p>
      <template #actions>
        <Tooltip text="Whoever has the link can read the list. Only members can change it."><Button>Copy link</Button></Tooltip>
        <Button variant="primary" @click="share = false">Done</Button>
      </template>
    </Dialog>
  </section>
</template>

<style scoped>
.first { min-height: 20rem; }
.row { display: flex; flex-wrap: wrap; gap: var(--ui-space-3); align-items: center; }
.invoice { display: flex; flex-wrap: wrap; gap: var(--ui-space-4) var(--ui-space-6); align-items: center; justify-content: space-between; max-width: 40rem; padding-block: var(--ui-space-2); }
.who { margin: 0; color: var(--ui-ink-2); }
.who strong { display: block; color: var(--ui-ink); }
.toolbar { gap: var(--ui-space-1); }
.rail { display: flex; flex-direction: column; gap: var(--ui-space-1); width: max-content; }
.tool { display: inline-grid; place-items: center; min-width: var(--ui-control-h); min-height: var(--ui-control-h); padding: 0; background: none; border: 0; border-radius: var(--ui-radius-control); color: var(--ui-ink-2); }
.file { display: flex; align-items: center; gap: var(--ui-space-2); width: 16rem; max-width: 100%; min-height: var(--ui-control-h); padding: 0 var(--ui-space-2); background: none; border: 0; border-radius: var(--ui-radius-control); color: var(--ui-ink); font: inherit; text-align: start; }
.name { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
@media (hover: hover) {
  .tool:hover, .file:hover { background: var(--ui-surface-2); color: var(--ui-ink); }
}
</style>
