<script setup lang="ts">
// The decision about the document on the screen, in its two forms: approve or file. Beside the page
// it is what stands in a pane, its buttons at the foot; under a narrow page it is a bar, and the rest
// of it a panel that opens from there.
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { LiveRead } from '@/api/vue'
import ActionBar from '../../../../../ui/ActionBar/ActionBar.vue'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Menu, { type MenuItem } from '../../../../../ui/Menu/Menu.vue'
import PaneFoot from '../../../../../ui/Panes/PaneFoot.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import Sheet from '../../../../../ui/Sheet/Sheet.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { useSubmit } from '../../../../../ui/submit'
import { documentAt } from '../document/address'
import { me, personOf } from '../model/people'
import type { Id } from '../model/types'
import AnswerButtons from '../parts/AnswerButtons.vue'
import HandOverDialog from '../parts/HandOverDialog.vue'
import OtherDocument from '../parts/OtherDocument.vue'
import { usePlace, useWayToPage } from '../parts/place'
import type { DeskItem, FolderRow } from '../world'
import ApprovePane from './ApprovePane.vue'
import DuplicatePane from './DuplicatePane.vue'
import { useFinding } from './findings'
import FileForm from './FileForm.vue'
import SendBackDialog from './SendBackDialog.vue'
import type { Decisions } from './useDecisions'

const props = defineProps<{ item: DeskItem; decisions: Decisions; customers: readonly Id[]; folders: LiveRead<FolderRow[]>; gone: boolean; narrow: boolean; /** Its name stands on the screen: from now on keys and presses are meant for this one. */ settled: boolean }>()
const emit = defineEmits<{ next: []; /** A press or a click meant for the one before: the next one waits a little longer. */ early: [] }>()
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
/** The panel covers the page a place is on. */
const place = usePlace()
const { toPage, arrived } = useWayToPage(place, details)
/** A place on the page was pressed: what was read or found there lies in the panel of a phone, which opens for it. */
async function follow(block: string): Promise<void> {
  if (!props.narrow || kind.value === 'reading' || kind.value === 'duplicate') return
  details.value = true
  await nextTick()
  place.follow(block)
}
defineExpose({ follow })
const other = ref<{ id: Id; title: string; marked: string[] }>()
function openOther(id: Id, marked: string[] = []): void {
  other.value = { id, marked, title: props.item.names[id] ?? '' }
  beside.value = true
}
const form = useTemplateRef<{ busy: boolean }>('form')
/** What can be done with it beside deciding it. With room its name over the page leads to the document itself. */
const more = computed((): MenuItem[] => [
  { label: t('documents.desk.openDocument'), icon: 'file-text', to: documentAt(props.item.document.id) },
  kind.value === 'approve'
    ? { label: t('documents.desk.handOver'), icon: 'send', action: 'handOverStep', disabled: busy.value, run: () => { handingOver.value = true } }
    : { label: t('documents.desk.notOurs'), icon: 'trash', action: 'trashDocuments', danger: true, disabled: busy.value, run: () => void discarding.submit() },
])
const refusal = computed(() => approval.error.value || discarding.error.value)

const submitForm = (): void => document.querySelector<HTMLFormElement>('#desk-file')?.requestSubmit()
async function toFirstField(): Promise<void> {
  if (props.narrow) details.value = true
  await nextTick()
  document.querySelector<HTMLElement>('#desk-file input')?.focus()
}
/** One answer at a time: while one is on its way the others wait, or a document would be filed and lie in the trash. */
const busy = computed(() => approval.busy.value || discarding.busy.value || form.value?.busy === true)
const free = computed(() => props.settled && !props.gone && !busy.value)
/** The next one comes up under a finger that is still pressing: the second half of a double click was meant for the one before. */
function hold(event: MouseEvent): void {
  if (props.settled || !(event.target as Element).closest('[data-action]')) return
  event.preventDefault()
  event.stopPropagation()
  emit('early')
}
useShortcuts(() => t('documents.desk.keys.group'), () => [
  { keys: 'a', label: t('documents.desk.keys.approve'), run: () => void approval.submit(), when: free.value && kind.value === 'approve' },
  { keys: 'r', label: t('documents.desk.keys.sendBack'), run: () => { sendingBack.value = true }, when: free.value && kind.value === 'approve' },
  { keys: 'f', label: t('documents.desk.keys.file'), run: submitForm, when: free.value && kind.value === 'file' },
  { keys: 'e', label: t('documents.desk.keys.first'), run: () => void toFirstField(), when: free.value && kind.value === 'file' },
  { keys: 'mod+enter', label: t('documents.desk.keys.submit'), run: submitForm, when: free.value && kind.value === 'file', inFields: true },
])
</script>

<template>
  <div class="decision" :data-document="item.document.id" @click.capture="hold">
    <!-- What else can be done with it stands at the name of the decision: the foot has the answers, in one line. -->
    <PaneHead v-if="!narrow" :title="title">
      <template v-if="!gone && kind === 'approve'" #actions><Button size="sm" variant="ghost" aria-haspopup="dialog" data-action="handOverStep" :disabled="busy" @click="handingOver = true">{{ t('documents.desk.handOver') }}</Button></template>
      <template v-else-if="!gone && kind === 'file'" #actions><Button size="sm" variant="ghost" data-action="trashDocuments" :label="t('documents.desk.notOurs')" :disabled="busy" :loading="discarding.busy.value" @click="discarding.submit"><Icon name="trash" /></Button></template>
    </PaneHead>
    <component :is="narrow ? Sheet : 'div'" v-bind="narrow ? { modelValue: details, title, error: refusal, 'onUpdate:modelValue': (now: boolean) => { details = now }, onClose: arrived } : { class: 'body' }">
      <p v-if="kind === 'reading'" class="reading" role="status"><Icon name="loader-circle" busy />{{ t('documents.parts.reading') }}</p>
      <ApprovePane v-else-if="kind === 'approve'" :item="item" @open="openOther" @shown="toPage" />
      <DuplicatePane v-else-if="kind === 'duplicate'" :item="item" @compare="openOther(item.document.duplicateOf!)" />
      <!-- Pressed at once it would say that no folder is chosen: the form comes with them, or with what became of them. -->
      <Skeleton v-else-if="folders.loading.value && !folders.data.value" :lines="6" />
      <FileForm v-else ref="form" :item="item" :customers="customers" :folders="folders" :file="decisions.file" :clips="narrow" />
      <template v-if="narrow && kind === 'file'" #actions><Button type="submit" form="desk-file" variant="primary" data-action="fileDocument" :disabled="busy" :loading="form?.busy ?? false">{{ t('documents.desk.fileAction') }}</Button></template>
      <!-- Whoever has read it through decides here, without closing it first. -->
      <template v-else-if="narrow && kind === 'approve' && !gone" #actions><AnswerButtons :busy="approval.busy.value" @approve="approval.submit" @send-back="sendingBack = true" /></template>
    </component>

    <component :is="narrow ? 'div' : PaneFoot" v-if="kind !== 'reading'" :class="{ 'documents-bar': narrow, bar: narrow }">
      <Banner v-if="refusal || gone" :variant="gone ? 'info' : 'danger'">{{ refusal || t('documents.desk.gone') }}<template v-if="gone" #action><Button size="sm" @click="emit('next')">{{ t('documents.desk.goNext') }}</Button></template></Banner>
      <button v-if="narrow && finding && !gone" type="button" class="finding" @click="details = true"><Icon :name="finding.icon" :class="{ warns: finding.warns }" /><span>{{ finding.text }}<small v-if="finding.why">{{ finding.why }}</small></span><Icon name="chevron-up" /></button>
      <ActionBar v-if="!gone" :sticky="false" class="actions">
        <template v-if="narrow && kind !== 'duplicate'" #danger>
          <Menu :items="more" align="start" :label="t('documents.desk.more')" />
        </template>
        <AnswerButtons v-if="kind === 'approve'" keys :busy="approval.busy.value" @approve="approval.submit" @send-back="sendingBack = true" />
        <template v-else-if="kind === 'duplicate'">
          <Button :disabled="busy" @click="again = true">{{ t('documents.desk.fileAnyway') }}</Button>
          <Button variant="primary" data-action="trashDocuments" :loading="discarding.busy.value" @click="discarding.submit">{{ t('documents.desk.discard') }}</Button>
        </template>
        <Button v-else-if="narrow" variant="primary" aria-haspopup="dialog" data-action="fileDocument" @click="details = true">{{ t('documents.desk.fileTitle') }}</Button>
        <Button v-else type="submit" form="desk-file" variant="primary" data-action="fileDocument" :disabled="busy" :loading="form?.busy ?? false">{{ t('documents.desk.fileAction') }}</Button>
      </ActionBar>
    </component>

    <template v-if="item.route">
      <SendBackDialog v-model="sendingBack" :item="item" :send-back="decisions.sendBack" />
      <HandOverDialog v-model="handingOver" :route="item.route" :from="personOf(me)" :hand-over="decisions.handOver" />
    </template>
    <OtherDocument v-if="other" v-model="beside" :id="other.id" :title="other.title" :marked="other.marked" :against="item.document" />
  </div>
</template>

<style>
/* The toast that offers Undo stands above the finding and the buttons for the next document, not on them. The
   document lies over the tabs of the phone, whose height it would keep free as well. */
:root:has(.documents-bar) { --ui-toast-lift: calc(2 * var(--ui-control-h) + 3 * var(--ui-space-3) - var(--ui-tabbar-h)); }
@media (max-height: 30rem) and (min-width: 40rem) { :root:has(.documents-bar) { --ui-toast-lift: calc(var(--ui-control-h) + 2 * var(--ui-space-3) - var(--ui-tabbar-h)); } }
</style>

<style scoped>
.decision { display: contents; }
.body { font-size: var(--ui-text-sm); }
.reading { display: flex; align-items: center; gap: var(--ui-space-2); margin: 0; color: var(--ui-ink-2); }
.actions { flex: 1; margin: 0; padding: 0; }
.bar { flex: none; display: grid; gap: var(--ui-space-2); padding: var(--ui-space-2) var(--ui-page-p) max(var(--ui-space-3), env(safe-area-inset-bottom, 0px)); border-block-start: var(--ui-border-width) solid var(--ui-divider); background: var(--ui-surface); }
/* On a phone on its side, or with large letters, the page needs the height: one line for both, or for what was found. */
@media (max-height: 30rem) {
  .bar { grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr)); align-items: center; }
  .finding > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
}
.finding { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: var(--ui-space-2); min-block-size: var(--ui-control-h); padding: 0; border: 0; background: none; color: var(--ui-ink); font: inherit; font-weight: var(--ui-weight-semibold); text-align: start; cursor: pointer; }
.finding small { display: block; color: var(--ui-ink-2); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); text-wrap: pretty; }
.finding .warns { color: var(--ui-warning); }
</style>
