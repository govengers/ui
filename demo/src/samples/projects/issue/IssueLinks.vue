<script setup lang="ts">
// What an issue waits for, and what waits for it, a release, too. Links are added and taken away here; a circle is
// refused in words.
import { nextTick, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLiveConnection } from '@/api/vue'
import Button from '../../../../../ui/Button/Button.vue'
import Combobox from '../../../../../ui/Combobox/Combobox.vue'
import { afterPress } from '../../../../../ui/Field/validity'
import type { OptionSearch } from '../../../../../ui/OptionList/options'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { useCommands } from '../commands'
import { isOpen } from '../rules/issues'
import type { IssueRecord } from '../server/reads'
import { live } from '../world'
import { useLevel } from '../parts/level'
import Linked from './Linked.vue'

const props = defineProps<{ record: IssueRecord }>()
const { t } = useI18n()
const level = useLevel()
const connection = useLiveConnection()
const { linkIssue } = useCommands()

const adding = ref(false)
const field = useTemplateRef<{ focus: () => void }>('field')
async function begin(): Promise<void> {
  adding.value = true
  await nextTick()
  field.value?.focus()
}
/** Open issues, without itself and what it waits for already. */
const search: OptionSearch = async (text, signal) => {
  const page = await connection.value.query(live.issues, { filter: { where: { field: 'status', op: 'notIn', value: ['done', 'cancelled'] }, ...(text === '' ? {} : { search: text }) }, limit: 12 }, { signal })
  const has = new Set([props.record.issue.id, ...props.record.issue.blockedBy])
  return { options: page.items.filter(({ id }) => !has.has(id)).map(({ id, title }) => ({ value: id, label: `${id} ${title}` })) }
}
async function add(id: string | number | null): Promise<void> {
  if (id === null) return
  adding.value = false
  await linkIssue(props.record.issue, String(id))
}
const remove = (id: string): unknown => linkIssue(props.record.issue, id, true)
</script>

<template>
  <section class="links">
    <component :is="`h${level}`" class="heading">{{ t('projects.issue.waitsFor') }}<Button v-if="!adding" size="sm" variant="ghost" :label="t('projects.issue.addLink')" @click="begin"><template #icon><Icon name="plus" /></template></Button></component>
    <ul v-if="record.waits.length > 0">
      <Linked v-for="issue in record.waits" :key="issue.id" :to="issue">
        <Button size="sm" variant="ghost" :label="t('projects.issue.removeLink', { id: issue.id })" data-action="linkIssue" @click="remove(issue.id)"><template #icon><Icon name="x" /></template></Button>
      </Linked>
    </ul>
    <Combobox v-if="adding" ref="field" :model-value="null" :search="search" name="blockedBy" :aria-label="t('projects.issue.addLink')" :placeholder="t('projects.issue.findIssue')" @update:model-value="add" @focusout="afterPress(() => { adding = false })" />
    <p v-else-if="record.waits.length === 0 && record.issue.blockedBy.length > 0 && isOpen(record.issue)" class="none">{{ t('projects.issue.waitsForNone') }}</p>
  </section>
  <section v-if="record.holds.length + record.gates.length > 0" class="links">
    <component :is="`h${level}`" class="heading">{{ t('projects.issue.holdsUp') }}</component>
    <ul><Linked v-for="other in [...record.holds, ...record.gates]" :key="other.id" :to="other" /></ul>
  </section>
</template>

<style scoped>
.links { display: grid; gap: var(--ui-space-2); font-size: var(--ui-text-sm); }
.heading { display: flex; align-items: center; justify-content: space-between; min-height: var(--ui-control-h-sm); font-size: var(--ui-text-md); }
ul { display: grid; gap: var(--ui-space-1); margin: 0; padding: 0; list-style: none; }
.none { color: var(--ui-muted); }
</style>
