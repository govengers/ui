<script setup lang="ts">
// A project beside its plan: what it is for, how it stands in the words of who leads it, and what is
// still to do. Its phases stand on the time line and are not said again.
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import Button from '../../../../../ui/Button/Button.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import ProgressBar from '../../../../../ui/ProgressBar/ProgressBar.vue'
import SegmentedControl from '../../../../../ui/SegmentedControl/SegmentedControl.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import Textarea from '../../../../../ui/Textarea/Textarea.vue'
import { useSubmit } from '../../../../../ui/submit'
import { vWithin } from '../../../../../ui/rows'
import { useCommands } from '../commands'
import { useDirectory } from '../directory'
import Linked from '../issue/Linked.vue'
import Mark from '../Mark.vue'
import { marks } from '../marks'
import { healths, type Health } from '../model'
import Who from '../parts/Who.vue'
import type { PlannedProject } from '../server/reads'
import { useWords } from '../words'
import { live } from '../world'

/** A note that is being written; the page keeps it while something else is looked at. */
export interface NoteDraft { health: Health; text: string }
const props = defineProps<{ project: PlannedProject }>()
const draft = defineModel<NoteDraft | undefined>('draft')
const { t } = useI18n()
const words = useWords()
const { firstNameOf } = useDirectory()
const { postUpdate, explain } = useCommands()

const notes = useLive(live.notes, () => ({ filter: { where: { field: 'project', op: 'eq', value: props.project.id } }, limit: 5 }))
const issues = useLive(live.issues, () => ({ filter: { where: { and: [{ field: 'project', op: 'eq', value: props.project.id }, { field: 'status', op: 'in', value: ['todo', 'doing', 'review'] }] } }, limit: 50 }))
/** Begun first, then in the order of the board. */
const rank = { review: 0, doing: 0, todo: 1 } as Record<string, number>
const open = computed(() => [...(issues.data.value?.items ?? [])].sort((left, right) => rank[left.status]! - rank[right.status]!))

const options = computed(() => healths.map((value) => ({ value, label: t(marks.health[value].word) })))
const starter = useTemplateRef<InstanceType<typeof Button>>('starter')
const field = useTemplateRef<InstanceType<typeof Textarea>>('field')
const write = (): void => { draft.value = { health: props.project.health, text: '' } }
/** Begun here or on the page: whoever begins a note writes. */
watch(() => draft.value !== undefined, async (writing) => {
  if (!writing) return
  await nextTick()
  field.value?.focus()
}, { immediate: true })
async function stop(): Promise<void> {
  draft.value = undefined
  await nextTick()
  ;(starter.value?.$el as HTMLElement | undefined)?.focus()
}
const { form, busy, error, errors } = useSubmit(async () => {
  if (draft.value === undefined) return
  await postUpdate(props.project, draft.value.health, draft.value.text.trim(), { onFailure: 'throw' })
  await stop()
})
</script>

<template>
  <PaneHead :title="project.name" />
  <div class="project">
    <div class="about">
      <p class="goal">{{ project.goal }}</p>
      <p class="lead"><Mark kind="health" :value="project.health" /><span class="who"><Who :id="project.lead" named /></span></p>
    </div>

    <section>
      <h3>{{ t('projects.project.notes') }}<Button v-if="!draft" ref="starter" size="sm" @click="write"><template #icon><Icon name="pencil" /></template>{{ t('projects.project.write') }}</Button></h3>
      <form v-if="draft" v-bind="form" class="write">
        <Field :label="t('projects.project.health')" group><SegmentedControl v-model="draft.health" name="health" size="sm" block :options="options" /></Field>
        <Field :label="t('projects.project.text')" :error="errors.text" required><Textarea ref="field" v-model="draft.text" name="text" :rows="3" /></Field>
        <p v-if="error" role="alert" class="error">{{ error }}</p>
        <div class="answer"><Button type="submit" variant="primary" data-action="postUpdate" :loading="busy">{{ t('projects.project.post') }}</Button><Button variant="ghost" :disabled="busy" @click="stop">{{ t('projects.project.cancel') }}</Button></div>
      </form>
      <Skeleton v-if="notes.loading.value && !notes.data.value" shape="text" :count="2" />
      <p v-else-if="notes.error.value" role="alert" class="error">{{ explain(notes.error.value) }}</p>
      <p v-else-if="notes.data.value?.items.length === 0" class="quiet">{{ t('projects.project.notesNone') }}</p>
      <TransitionGroup v-else v-within tag="ol" name="ui-list" class="notes" @before-leave="(row) => row.setAttribute('inert', '')">
        <li v-for="note in notes.data.value?.items" :key="note.id">
          <p class="by"><Mark v-if="note.health !== project.health" kind="health" :value="note.health" /><span>{{ firstNameOf(note.by) }}, <time :datetime="note.at" :title="words.exact(note.at)">{{ words.moment(note.at) }}</time></span></p>
          <p>{{ words.filled(note.text) }}</p>
        </li>
      </TransitionGroup>
    </section>

    <section>
      <h3>{{ t('projects.project.open') }}</h3>
      <template v-if="project.days > 0">
        <p class="done">{{ t('projects.project.days', { done: project.done, days: words.days(project.days) }) }}</p>
        <ProgressBar :label="t('projects.project.days', { done: project.done, days: words.days(project.days) })" :value="project.done / project.days" still />
      </template>
      <Skeleton v-if="issues.loading.value && !issues.data.value" shape="text" :count="3" />
      <p v-else-if="issues.error.value" role="alert" class="error">{{ explain(issues.error.value) }}</p>
      <p v-else-if="open.length === 0" class="quiet">{{ t(project.days > 0 ? 'projects.project.openNone' : 'projects.project.noDays') }}</p>
      <ul v-else><Linked v-for="issue in open" :key="issue.id" :to="issue" /></ul>
    </section>
  </div>
</template>

<style scoped>
.project { display: grid; gap: var(--ui-space-6); font-size: var(--ui-text-sm); line-height: var(--ui-leading); }
.about, section, .write { display: grid; gap: var(--ui-space-3); }
.goal { font-size: var(--ui-text-md); }
.lead, .by { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-1) var(--ui-space-3); }
h3 { display: flex; align-items: center; justify-content: space-between; min-height: var(--ui-control-h-sm); font-size: var(--ui-text-sm); }
.notes { position: relative; margin: 0; padding: 0; list-style: none; }
.notes > li + li { margin-block-start: var(--ui-space-4); }
.by > span, .quiet { color: var(--ui-muted); }
ul { display: grid; gap: var(--ui-space-2); margin: 0; padding: 0; list-style: none; }
.answer { display: flex; gap: var(--ui-space-2); }
.error { color: var(--ui-danger); }
</style>
