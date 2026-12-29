<script setup lang="ts">
// One report: what was said, the facts around it, what administrators keep for themselves, and at the end the
// picture and the errors that came along. Text and facts are there with the row; the rest is read here.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useLive } from '@/api/vue'
// In a project: import { live, type Feedback, type FeedbackStatus, type UpdateFeedback } from '@/api/api'
import { live, type Feedback, type FeedbackStatus, type UpdateFeedback } from '@/fake/api'
import FeedbackLine from '../../ui/blocks/FeedbackCapture/FeedbackLine.vue'
import Lightbox from '../../ui/blocks/Lightbox/Lightbox.vue'
import Button from '../../ui/Button/Button.vue'
import CopyButton from '../../ui/CopyButton/CopyButton.vue'
import DescriptionList, { type Description } from '../../ui/DescriptionList/DescriptionList.vue'
import EmptyState from '../../ui/EmptyState/EmptyState.vue'
import Icon from '../../ui/Icon/Icon.vue'
import PaneFoot from '../../ui/Panes/PaneFoot.vue'
import PaneHead from '../../ui/Panes/PaneHead.vue'
import Skeleton from '../../ui/Skeleton/Skeleton.vue'
import { formatDateTime } from '../../ui/format'
import { useShortcuts } from '../../ui/shortcuts'
import { errorText } from '../../ui/submit'
import DoneDialog from './DoneDialog.vue'
import { alongOf, codeOf, keyOf, kindOf, nextOf, placeOf, priorities, taskOf } from './reports'

/** Give it the id as its key: what is written in it belongs to that one. */
const props = defineProps<{ id: string; /** Its row, where the list has it: then most of it stands at once. */ known: Feedback | undefined; single: boolean; update: (id: string, body: UpdateFeedback) => Promise<unknown> }>()
const emit = defineEmits<{ decide: [report: Feedback, status: FeedbackStatus, doneIn: string]; back: [] }>()
const { t, locale } = useI18n({ useScope: 'global' })
const router = useRouter()

const read = useLive(live['feedback.item'], () => ({ id: props.id }))
const report = computed(() => read.data.value ?? props.known)
/** A link may name one that was deleted, or never was. */
const gone = computed(() => codeOf(read.error.value) === 'not_found')
const along = computed(() => read.data.value && alongOf(read.data.value))
const title = computed(() => (report.value ? t('feedback.from', { kind: t(kindOf[report.value.type].word), name: report.value.createdByName || t('feedback.nobody') }) : ''))
const when = computed(() => (report.value ? formatDateTime(report.value.createdAt, locale.value) : ''))
const place = computed(() => placeOf(report.value?.page ?? null))
const task = computed(() => (read.data.value && along.value ? taskOf(read.data.value, along.value, { t, sent: when.value, link: new URL(router.resolve({ query: { item: props.id } }).href, location.href).href }) : ''))

/** Only what was said: a question has no severity, and without the technical details there is no page. */
const facts = computed((): Description[] => {
  const { page, severity, about } = report.value!
  return [
    ...(about ? [{ key: 'about', label: t('feedback.fields.about'), value: about, wide: true }] : []),
    ...(page === null ? [] : [{ key: 'page', label: t('feedback.fields.page'), value: place.value?.text, wide: true }]),
    ...(severity === null ? [] : [{ key: 'severity', label: t('feedback.fields.severity'), value: t(`feedback.severity.${severity}`) }]),
    ...(page === null ? [] : [
      { key: 'browser', label: t('feedback.fields.browser'), value: along.value && (along.value.browser || null) },
      { key: 'version', label: t('feedback.fields.version'), value: along.value && (along.value.version || null), empty: t('feedback.unknownVersion') },
    ]),
  ]
})
const own = computed((): Description[] => {
  const { priority, status, doneIn, note } = report.value!
  return [
    { key: 'priority', label: t('feedback.fields.priority'), value: priority > 0 ? t(`feedback.priority.${priority}`) : null, empty: t('feedback.noPriority'), edit: { value: priority || '', options: priorities.filter((each) => each > 0).map((value) => ({ value, label: t(`feedback.priority.${value}`) })) } },
    ...(status === 'done' ? [{ key: 'doneIn', label: t('feedback.fields.doneIn'), value: doneIn, empty: t('feedback.noDoneIn'), edit: true }] : []),
    { key: 'note', label: t('feedback.fields.note'), value: note, empty: t('feedback.noNote'), edit: { multiline: true }, wide: true },
  ]
})
// An emptied priority comes as '', which is the number for none.
const save = (key: string, value: string): Promise<unknown> => props.update(props.id, key === 'priority' ? { priority: Number(value) } : { [key]: value })

const steps = computed(() => (report.value ? nextOf[report.value.status] : []))
const asking = ref(false)
function decide(status: FeedbackStatus): void {
  // A question is answered, not released.
  if (status === 'done' && report.value!.type !== 'question') asking.value = true
  else emit('decide', report.value!, status, '')
}
const wordOf = (status: FeedbackStatus): string => t(status === 'planned' && report.value?.status === 'done' ? 'feedback.actAgain' : `feedback.act.${status}`)
useShortcuts(() => t('feedback.keys.group'), () => steps.value.map((status) => ({ keys: keyOf[status], label: wordOf(status), run: () => decide(status) })))
const shown = ref<string>()
</script>

<template>
  <EmptyState v-if="gone" kind="not-found" class="alone" :title="t('feedback.gone')"><template #action><Button @click="emit('back')">{{ t('feedback.back') }}</Button></template></EmptyState>
  <EmptyState v-else-if="!report && read.error.value" kind="failed" class="alone" :title="t('feedback.failed')" :description="errorText(read.error.value, t)"><template #action><Button @click="read.retry()">{{ t('ui.retry') }}</Button></template></EmptyState>
  <Skeleton v-else-if="!report" :lines="6" />
  <template v-else>
    <PaneHead :title="title" :subtitle="t('feedback.sent', { when, status: t(`feedback.status.${report.status}`) })">
      <template #actions><CopyButton :value="task" :label="t('feedback.copyTask')" :icon-only="single" /></template>
    </PaneHead>
    <div class="report" :data-feedback="report.id">
      <p class="said">{{ report.text }}</p>
      <DescriptionList v-if="facts.length > 0" :items="facts" :loading="!along && !read.error.value">
        <template #value-page><a v-if="place?.href" :href="place.href" target="_blank" rel="noopener noreferrer" class="place">{{ place.text }}<Icon name="external-link" size="sm" /></a><template v-else>{{ place?.text }}</template></template>
      </DescriptionList>
      <section>
        <h3>{{ t('feedback.internal') }}</h3>
        <p class="hint">{{ t('feedback.internalHint') }}</p>
        <DescriptionList :items="own" :record="report.id" :of="title" :save="save" />
      </section>
      <section>
        <h3>{{ t('feedback.came') }}</h3>
        <p v-if="!along && read.error.value" class="failed" role="alert">{{ t('feedback.cameFailed') }} {{ errorText(read.error.value, t) }} <Button size="sm" @click="read.retry()">{{ t('ui.retry') }}</Button></p>
        <Skeleton v-else-if="!along" :lines="3" />
        <p v-else-if="!along.picture && along.entries.length === 0" class="hint">{{ t('feedback.cameNothing') }}</p>
        <template v-else>
          <button v-if="along.picture" type="button" class="picture" data-lightbox="picture" :aria-label="t('feedback.picture')" @click="shown = 'picture'"><img :src="along.picture" alt="" /></button>
          <ul v-if="along.entries.length > 0"><li v-for="(entry, index) in along.entries" :key="index"><FeedbackLine :entry="entry" /></li></ul>
          <Lightbox v-if="along.picture" v-model="shown" :items="[{ id: 'picture', name: t('ui.screenshotAlt'), alt: t('ui.screenshotAlt'), src: along.picture }]" :label="t('ui.screenshotAlt')" />
        </template>
      </section>
    </div>
    <PaneFoot>
      <!-- The second half of a double click would decide about the next one, which stands here by then. -->
      <Button v-for="(status, index) in steps" :key="status" data-action="updateFeedback" :data-status="status" :class="{ apart: status === 'declined' }" :variant="status === 'declined' ? 'ghost' : index === steps.length - 1 && steps.length > 1 ? 'primary' : 'secondary'"
        :aria-haspopup="status === 'done' && report.type !== 'question' ? 'dialog' : undefined" @click="(event: MouseEvent) => { if (event.detail < 2) decide(status) }">{{ wordOf(status) }}</Button>
    </PaneFoot>
    <DoneDialog v-model="asking" @done="(version) => emit('decide', report!, 'done', version)" />
  </template>
</template>

<style scoped>
.alone { margin-block: auto; }
.report { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-6); padding-block-end: var(--ui-space-6); }
.said { max-inline-size: var(--ui-measure); margin: 0; font-size: var(--ui-text-lg); white-space: pre-line; overflow-wrap: anywhere; text-wrap: pretty; }
.place > :deep(svg) { margin-inline-start: var(--ui-space-1); vertical-align: text-bottom; }
section { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-2); font-size: var(--ui-text-sm); }
h3 { margin: 0; font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
section p { margin: 0; }
.hint { color: var(--ui-muted); }
h3 + .hint { margin-block-start: calc(-1 * var(--ui-space-2)); }
.failed { color: var(--ui-danger); }
.picture { justify-self: start; max-inline-size: 100%; padding: 0; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-sm); background: var(--ui-surface-2); overflow: hidden; cursor: zoom-in; }
.picture:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
.picture img { display: block; max-inline-size: 100%; max-block-size: 14rem; }
ul { margin: 0; padding: 0; list-style: none; border-block: 1px solid var(--ui-border); }
li { padding-block: var(--ui-space-1); }
li + li { border-block-start: 1px solid var(--ui-border); }
/* Its word stands on the edge of the text, not the box around it. */
.apart { margin-inline: calc(-0.4 * var(--ui-control-h)) auto; }
</style>
