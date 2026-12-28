<script setup lang="ts">
import { onMounted, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Badge from '../Badge/Badge.vue'
import Button from '../Button/Button.vue'
import CopyButton from '../CopyButton/CopyButton.vue'
import Dialog from '../Dialog/Dialog.vue'
import { useCut } from '../fit'
import { formatCurrency, formatDate } from '../format'
import Icon from '../Icon/Icon.vue'
import type { IconName } from '../Icon/icons'
import { ariaKeys, useShortcuts, type Chord } from '../shortcuts'
import Textarea from '../Textarea/Textarea.vue'
import Tooltip from './Tooltip.vue'

const { locale } = useI18n()
const lines: [string, number][] = [['36 desk lamps, brass', 3034.8], ['12 shelf ends', 178.2], ['4 reading chairs, oak', 1516], ['Delivery to Hamburg', 64]]
const net = lines.reduce((sum, [, amount]) => sum + amount, 0)
const euro = (amount: number): string => formatCurrency(amount, locale.value, 'EUR')

const said = ref('')
const times = ref(1)
const again = () => { said.value = `Invoice 2026-0418 went to Harbour Books again, ${++times.value} times by now` }
const last = ref(418)
const duplicate = () => { said.value = `2026-0${++last.value} is a draft with the same lines` }
useShortcuts('Invoice', [{ keys: 'r', label: 'Send again', run: again }, { keys: 'd', label: 'Duplicate', run: duplicate }])

// How a note is set: the same function behind the button and behind its keys.
const style = ref({ bold: false, italic: true, code: false })
const tools: { icon: IconName; label: string; keys: Chord; name: keyof typeof style.value }[] = [
  { icon: 'letter-b', label: 'Bold', keys: 'mod+b', name: 'bold' },
  { icon: 'italic', label: 'Italic', keys: 'mod+i', name: 'italic' },
  { icon: 'code', label: 'Code', keys: 'mod+e', name: 'code' },
]
const editor = useTemplateRef<HTMLElement>('editor')
const note = ref('Ring at gate 3, the bell at the front does not work.')
const turn = (name: keyof typeof style.value) => { style.value[name] = !style.value[name] }
useShortcuts('Note', tools.map(({ keys, label, name }) => ({ keys, label, run: () => turn(name), inFields: true })), { scope: editor })

const rail: { icon: IconName; label: string }[] = [{ icon: 'house', label: 'Overview' }, { icon: 'users', label: 'Customers' }, { icon: 'settings', label: 'Settings' }]
const area = ref('Customers')
const share = ref(false)
const open = ref(false)
const file = useTemplateRef<HTMLElement>('file')
const cut = useCut(file)
// Shown on load, as Tab would: the picture of this piece has a panel in it.
const invoice = ref<HTMLElement | null>(null)
onMounted(() => [...(invoice.value?.querySelectorAll('button') ?? [])].at(-1)?.focus({ preventScroll: true }))
</script>

<template>
  <section>
    <h2>Sending an invoice again</h2>
    <div class="invoice">
      <p class="who"><strong>Invoice 2026-0418</strong> Harbour Books, due {{ formatDate('2027-01-14', locale) }} <Badge variant="warning">Open</Badge></p>
      <dl class="lines">
        <div v-for="[what, amount] in lines" :key="what"><dt>{{ what }}</dt><dd>{{ euro(amount) }}</dd></div>
        <div><dt>VAT 19 %</dt><dd>{{ euro(net * 0.19) }}</dd></div>
        <div class="sum"><dt>To pay</dt><dd>{{ euro(net * 1.19) }}</dd></div>
      </dl>
      <div ref="invoice" class="row acts">
        <Tooltip text="A copy with a new number. This invoice stays as it is." keys="d"><Button :aria-keyshortcuts="ariaKeys('d')" @click="duplicate">Duplicate</Button></Tooltip>
        <Tooltip text="Emails Harbour Books again. The due date stays as it is." keys="r"><Button variant="primary" :aria-keyshortcuts="ariaKeys('r')" @click="again">Send again</Button></Tooltip>
      </div>
      <p class="said" role="status">{{ said }}</p>
    </div>
  </section>
  <section>
    <h2>A note for the driver</h2>
    <div ref="editor" class="editor">
      <div class="row toolbar" role="group" aria-label="Formatting">
        <button v-for="tool in tools" :key="tool.icon" type="button" class="tool" :aria-label="tool.label" :aria-pressed="style[tool.name]" :aria-keyshortcuts="ariaKeys(tool.keys)" @click="turn(tool.name)">
          <Icon :name="tool.icon" />
          <Tooltip :text="tool.label" :keys="tool.keys" kind="label" />
        </button>
      </div>
      <Textarea v-model="note" name="note" aria-label="Note" :rows="2" :class="style" />
    </div>
  </section>
  <section>
    <h2>Navigation without words</h2>
    <nav class="rail" aria-label="Areas">
      <button v-for="item in rail" :key="item.icon" type="button" class="tool" :aria-label="item.label" :aria-current="area === item.label ? 'page' : undefined" @click="area = item.label">
        <Icon :name="item.icon" />
        <Tooltip :text="item.label" kind="label" placement="end" />
      </button>
    </nav>
  </section>
  <section>
    <h2>The whole name of a file</h2>
    <button type="button" class="file" :aria-expanded="open" aria-controls="signed" @click="open = !open"><Icon name="file-text" /><span ref="file" class="name">Delivery note 2026-1187, Harbour Books, second part.pdf</span><Tooltip v-if="cut" text="Delivery note 2026-1187, Harbour Books, second part.pdf" kind="label" /></button>
    <p v-show="open" id="signed" class="said">Signed by Ines Duarte on {{ formatDate('2026-12-18', locale) }}, 14 boxes</p>
  </section>
  <section>
    <h2>Sharing a list</h2>
    <Button @click="share = true">Share the list</Button>
    <Dialog v-model="share" size="sm" title="Share the list">
      <p>Whoever has the link can read the list of customers. Only its three members can change it.</p>
      <template #actions>
        <Tooltip text="The link stays the same until a member makes a new one."><CopyButton variant="secondary" size="md" icon="link" label="Copy link" value="https://example.com/customers?share=k7Qz" /></Tooltip>
        <Button variant="primary" @click="share = false">Done</Button>
      </template>
    </Dialog>
  </section>
</template>

<style scoped>
.row { display: flex; flex-wrap: wrap; gap: var(--ui-space-3); align-items: center; }
.invoice { max-width: 34rem; }
/* The tooltips of the actions open into free room, not over the amounts. */
.acts { justify-content: end; margin-block-start: var(--ui-space-3); }
.said { min-height: 1lh; margin: var(--ui-space-2) 0 0; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.lines { margin: var(--ui-space-3) 0 0; }
.lines div { display: flex; justify-content: space-between; gap: var(--ui-space-4); padding-block: var(--ui-space-2); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.lines dd { margin: 0; font-variant-numeric: tabular-nums; }
.lines .sum { font-weight: var(--ui-weight-semibold); }
.who { margin: 0; color: var(--ui-ink-2); }
.who strong { display: block; color: var(--ui-ink); }
.editor { display: grid; gap: var(--ui-space-1); max-width: 34rem; }
.toolbar { gap: var(--ui-space-1); }
.bold { font-weight: var(--ui-weight-semibold); }
.italic { font-style: italic; }
.code { font-family: var(--ui-font-mono); }
.rail { display: flex; flex-direction: column; gap: var(--ui-space-1); width: max-content; }
.tool { display: inline-grid; place-items: center; min-width: var(--ui-control-h); min-height: var(--ui-control-h); padding: 0; background: none; border: 0; border-radius: var(--ui-radius-control); color: var(--ui-ink-2); }
.file { display: flex; align-items: center; gap: var(--ui-space-2); width: 16rem; max-width: 100%; min-height: var(--ui-control-h); padding: 0 var(--ui-space-2); background: none; border: 0; border-radius: var(--ui-radius-control); color: var(--ui-ink); font: inherit; text-align: start; }
.name { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
/* No tooltip under a finger: there the whole name stands. */
@media (pointer: coarse) { .name { white-space: normal; overflow-wrap: anywhere; } }
.tool:is([aria-pressed="true"], [aria-current]) { background: var(--ui-current); color: var(--ui-on-current); }
@media (forced-colors: active) { .tool:is([aria-pressed="true"], [aria-current]) { forced-color-adjust: none; background: Highlight; color: HighlightText; } }
@media (hover: hover) {
  .tool:not([aria-pressed="true"], [aria-current]):hover, .file:hover { background: var(--ui-surface-2); color: var(--ui-ink); }
}
</style>
