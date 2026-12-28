<script setup lang="ts">
// The decision about the document on the screen, in its two forms: approve or file. Beside the page
// it is a pane whose buttons never scroll away; under a narrow page it is a bar, and the rest of it
// a panel that opens from there.
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import ActionBar from '../../../../../ui/ActionBar/ActionBar.vue'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Menu, { type MenuItem } from '../../../../../ui/Menu/Menu.vue'
import Sheet from '../../../../../ui/Sheet/Sheet.vue'
import { ariaKeys, useShortcuts } from '../../../../../ui/shortcuts'
import { useSubmit } from '../../../../../ui/submit'
import { documentAt } from '../document/address'
import { me, personOf } from '../model/people'
import type { Id } from '../model/types'
import HandOverDialog from '../parts/HandOverDialog.vue'
import OtherDocument from '../parts/OtherDocument.vue'
import type { DeskItem } from '../world'
import ApprovePane from './ApprovePane.vue'
import DuplicatePane from './DuplicatePane.vue'
import { useFinding } from './findings'
import FileForm from './FileForm.vue'
import SendBackDialog from './SendBackDialog.vue'
import type { Decisions } from './useDecisions'

const props = defineProps<{ item: DeskItem; decisions: Decisions; customers: readonly Id[]; gone: boolean; narrow: boolean; /** Its name stands on the screen: from now on keys are meant for this one. */ settled: boolean }>()
defineEmits<{ next: [] }>()
const { t } = useI18n()

const reading = computed(() => props.item.document.state === 'reading')
const again = ref(false)
const kind = computed(() => (reading.value ? 'reading' : props.item.task === 'approve' ? 'approve' : props.item.document.duplicateOf !== null && !again.value ? 'duplicate' : 'file'))
const title = computed(() => {
  const { type, version } = props.item.document
  if (kind.value === 'approve') return type === 'invoice' ? t('documents.desk.approveInvoice') : t('documents.desk.approveVersion', { n: version })
  return t(kind.value === 'duplicate' ? 'documents.desk.duplicate' : 'documents.desk.fileTitle')
})
const finding = useFinding(() => props.item)

const approval = useSubmit(() => props.decisions.approve(props.item))
const discarding = useSubmit(() => props.decisions.discard(props.item))
const [details, sendingBack, handingOver, beside] = [ref(false), ref(false), ref(false), ref(false)]
const other = ref<{ id: Id; title: string; marked: string[] }>()
function openOther(id: Id, marked: string[] = []): void {
  other.value = { id, marked, title: props.item.names[id] ?? '' }
  beside.value = true
}
const form = useTemplateRef<{ busy: boolean }>('form')
const more = computed((): MenuItem[] => [
  // With room its name over the page leads there.
  ...(props.narrow ? [{ label: t('documents.desk.openDocument'), icon: 'file-text' as const, to: documentAt(props.item.document.id) }] : []),
  kind.value === 'approve'
    ? { label: t('documents.desk.handOver'), icon: 'send', action: 'handOverStep', run: () => { handingOver.value = true } }
    : { label: t('documents.desk.notOurs'), icon: 'trash-2', action: 'trashDocuments', danger: true, run: () => void discarding.submit() },
])
const refusal = computed(() => approval.error.value || discarding.error.value)

const submitForm = (): void => document.querySelector<HTMLFormElement>('#desk-file')?.requestSubmit()
async function toFirstField(): Promise<void> {
  if (props.narrow) details.value = true
  await nextTick()
  document.querySelector<HTMLElement>('#desk-file input')?.focus()
}
const free = computed(() => props.settled && !props.gone && !approval.busy.value)
useShortcuts(() => t('documents.desk.keys.group'), () => [
  { keys: 'a', label: t('documents.desk.keys.approve'), run: () => void approval.submit(), when: free.value && kind.value === 'approve' },
  { keys: 'r', label: t('documents.desk.keys.sendBack'), run: () => { sendingBack.value = true }, when: free.value && kind.value === 'approve' },
  { keys: 'f', label: t('documents.desk.keys.file'), run: submitForm, when: free.value && kind.value === 'file' },
  { keys: 'e', label: t('documents.desk.keys.first'), run: () => void toFirstField(), when: free.value && kind.value === 'file' },
  { keys: 'mod+enter', label: t('documents.desk.keys.submit'), run: submitForm, when: free.value && kind.value === 'file', inFields: true },
])
</script>

<template>
  <component :is="narrow ? 'div' : 'aside'" class="decision" :data-narrow="narrow || undefined" :aria-label="narrow ? undefined : title">
    <component :is="narrow ? Sheet : 'div'" v-bind="narrow ? { modelValue: details, title, 'onUpdate:modelValue': (now: boolean) => { details = now } } : { class: 'body' }">
      <h2 v-if="!narrow" class="title">{{ title }}</h2>
      <p v-if="kind === 'reading'" class="reading" role="status"><Icon name="loader-circle" class="spin" />{{ t('documents.parts.reading') }}</p>
      <ApprovePane v-else-if="kind === 'approve'" :item="item" @open="openOther" @shown="details = false" />
      <DuplicatePane v-else-if="kind === 'duplicate'" :item="item" @compare="openOther(item.document.duplicateOf!)" />
      <FileForm v-else ref="form" :item="item" :customers="customers" :file="decisions.file" :clips="narrow" />
      <template v-if="narrow && kind === 'file'" #actions><Button type="submit" form="desk-file" variant="primary" data-action="fileDocument" :loading="form?.busy ?? false">{{ t('documents.desk.fileAction') }}</Button></template>
    </component>

    <div v-if="kind !== 'reading'" class="foot documents-foot">
      <Banner v-if="refusal || gone" :variant="gone ? 'info' : 'danger'">{{ refusal || t('documents.desk.gone') }}<template v-if="gone" #action><Button size="sm" @click="$emit('next')">{{ t('documents.desk.goNext') }}</Button></template></Banner>
      <button v-if="narrow && finding && !gone" type="button" class="finding" @click="details = true"><Icon :name="finding.icon" :class="{ warns: finding.warns }" /><span>{{ finding.text }}</span><Icon name="chevron-up" /></button>
      <ActionBar v-if="!gone" :sticky="false" class="bar">
        <template v-if="kind !== 'duplicate'" #danger>
          <Menu :items="more" align="start" :label="t('documents.desk.more')" />
        </template>
        <template v-if="kind === 'approve'">
          <Button aria-haspopup="dialog" :aria-keyshortcuts="ariaKeys('r')" @click="sendingBack = true">{{ t('documents.desk.sendBack') }}</Button>
          <Button variant="primary" data-action="approveDocument" :aria-keyshortcuts="ariaKeys('a')" :loading="approval.busy.value" @click="approval.submit">{{ t('documents.desk.approveAction') }}</Button>
        </template>
        <template v-else-if="kind === 'duplicate'">
          <Button @click="again = true">{{ t('documents.desk.fileAnyway') }}</Button>
          <Button variant="primary" data-action="trashDocuments" :loading="discarding.busy.value" @click="discarding.submit">{{ t('documents.desk.discard') }}</Button>
        </template>
        <Button v-else-if="narrow" variant="primary" @click="details = true">{{ t('documents.desk.fileTitle') }}</Button>
        <Button v-else type="submit" form="desk-file" variant="primary" data-action="fileDocument" :loading="form?.busy ?? false">{{ t('documents.desk.fileAction') }}</Button>
      </ActionBar>
    </div>

    <template v-if="item.route">
      <SendBackDialog v-model="sendingBack" :item="item" :send-back="decisions.sendBack" />
      <HandOverDialog v-if="item.route" v-model="handingOver" :route="item.route" :from="personOf(me)" :hand-over="(to, reason) => decisions.handOver(item, to, reason)" />
    </template>
    <OtherDocument v-if="other" v-model="beside" :id="other.id" :title="other.title" :marked="other.marked" :against="item.document" />
  </component>
</template>

<style>
/* The toast that offers Undo stands above the buttons for the next document, not on them. */
:root:has(.documents-foot) { --ui-toast-lift: calc(var(--ui-control-h) + 2 * var(--ui-space-3)); }
:root:has([data-narrow] > .documents-foot) { --ui-toast-lift: calc(2 * var(--ui-control-h) + 3 * var(--ui-space-3)); }
</style>

<style scoped>
.decision { display: flex; flex-direction: column; min-inline-size: 0; min-block-size: 0; background: var(--ui-surface); }
.body { position: relative; flex: 1; font-size: var(--ui-text-sm); min-block-size: 0; overflow: auto; padding: var(--ui-space-4) var(--ui-space-5) var(--ui-space-5); }
.title { margin: 0 0 var(--ui-space-3); font-size: var(--ui-text-lg); }
.reading { display: flex; align-items: center; gap: var(--ui-space-2); color: var(--ui-ink-2); }
.foot { display: grid; padding: 0 var(--ui-space-5); border-block-start: 1px solid var(--ui-divider); }
.finding { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: var(--ui-space-2); min-block-size: var(--ui-control-h); margin-block-end: calc(-1 * var(--ui-space-2)); padding: 0; border: 0; background: none; color: var(--ui-ink); font: inherit; font-weight: 600; text-align: start; cursor: pointer; }
.finding .warns { color: var(--ui-warning); }
[data-narrow] .foot { padding-inline: var(--ui-page-p); }
.foot > :not(.bar) { margin-block-start: var(--ui-space-3); }
.spin { animation: spin 1s linear infinite; }
@keyframes spin { to { rotate: 1turn; } }
@media (prefers-reduced-motion: reduce) { .spin { animation: none; } }
</style>
