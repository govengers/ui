<script setup lang="ts">
// What an issue waits for, and what waits for it. Links are added and taken away here; a circle is
// refused in words.
import { nextTick, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLiveConnection } from '@/api/vue'
import Button from '../../../../../ui/Button/Button.vue'
import Combobox from '../../../../../ui/Combobox/Combobox.vue'
import type { ComboboxSearch } from '../../../../../ui/Combobox/combobox'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { useCommands } from '../commands'
import type { IssueRecord } from '../server/reads'
import { live } from '../world'
import IssueRow from './IssueRow.vue'

const props = defineProps<{ record: IssueRecord }>()
const { t } = useI18n()
const connection = useLiveConnection()
const { updateIssue } = useCommands()

const adding = ref(false)
const field = useTemplateRef<InstanceType<typeof Combobox>>('field')
async function begin(): Promise<void> {
  adding.value = true
  await nextTick()
  field.value?.focus()
}
/** Open issues, without itself and what it waits for already. */
const search: ComboboxSearch = async (text, signal) => {
  const page = await connection.value.query(live.issues, { filter: { where: { field: 'status', op: 'notIn', value: ['done', 'cancelled'] }, ...(text === '' ? {} : { search: text }) }, limit: 12 }, { signal })
  const has = new Set([props.record.issue.id, ...props.record.issue.blockedBy])
  return { options: page.items.filter(({ id }) => !has.has(id)).map(({ id, title }) => ({ value: id, label: `${id} ${title}` })) }
}
async function add(id: string | number | null): Promise<void> {
  if (id === null) return
  adding.value = false
  await updateIssue(props.record.issue, { blockedBy: [...props.record.issue.blockedBy, String(id)] })
}
const remove = (id: string): unknown => updateIssue(props.record.issue, { blockedBy: props.record.issue.blockedBy.filter((other) => other !== id) })
</script>

<template>
  <section class="links">
    <h2>{{ t('projects.issue.waitsFor') }}<Button v-if="!adding" size="sm" variant="ghost" :label="t('projects.issue.addLink')" @click="begin"><template #icon><Icon name="plus" /></template></Button></h2>
    <ul v-if="record.waits.length > 0">
      <IssueRow v-for="issue in record.waits" :key="issue.id" :issue="issue">
        <Button size="sm" variant="ghost" :label="t('projects.issue.removeLink', { id: issue.id })" data-action="updateIssue" @click="remove(issue.id)"><template #icon><Icon name="x" /></template></Button>
      </IssueRow>
    </ul>
    <Combobox v-if="adding" ref="field" :model-value="null" :search="search" name="blockedBy" :aria-label="t('projects.issue.addLink')" :placeholder="t('projects.issue.findIssue')" @update:model-value="add" @focusout="adding = false" />
    <p v-else-if="record.waits.length === 0" class="none">{{ t('projects.issue.waitsForNone') }}</p>
  </section>
  <section v-if="record.holds.length > 0" class="links">
    <h2>{{ t('projects.issue.holdsUp') }}</h2>
    <ul><IssueRow v-for="issue in record.holds" :key="issue.id" :issue="issue" /></ul>
  </section>
</template>

<style scoped>
.links { display: grid; gap: var(--ui-space-2); font-size: var(--ui-text-sm); }
h2 { display: flex; align-items: center; justify-content: space-between; min-height: var(--ui-control-h-sm); font-size: var(--ui-text-md); }
ul { display: grid; gap: var(--ui-space-1); margin: 0; padding: 0; list-style: none; }
.none { color: var(--ui-muted); }
</style>
