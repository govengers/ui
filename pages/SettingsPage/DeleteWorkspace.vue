<script setup lang="ts">
// The way to delete everything: what goes, by name and number, the way to take it along first, and a
// question that wants the name of the company typed.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive, useLivePair } from '@/api/vue'
// In a project: import { calls, downloads, live } from '@/api/api'
import { calls, downloads, live } from '@/fake/api'
import Button from '../../ui/Button/Button.vue'
import Card from '../../ui/Card/Card.vue'
import { useConfirm } from '../../ui/Dialog/confirm'
import { useAgentAction } from '../../ui/agent/registry'
import { useSubmit } from '../../ui/submit'
import { deleteWorkspace } from './actions'

const props = defineProps<{ name: string }>()
const emit = defineEmits<{ deleted: [] }>()
const { t, locale } = useI18n()
const pair = useLivePair()

// REPLACE: what your workspace holds.
const customers = useLive(live.customers, { limit: 1 })
const orders = useLive(live.orders, { limit: 1 })
const users = useLive(live.users, { limit: 1 })
const counts = computed(() => [['customers', customers], ['orders', orders], ['people', users]] as const)
/** "90 customers", "617 orders", "8 people"; nothing while one of them is not read. */
const what = computed(() => {
  const all = counts.value.map(([key, read]) => ({ key, n: read.data.value?.total }))
  if (all.some(({ n }) => n === undefined)) return undefined
  const [goes, who] = [all.slice(0, 2), all[2]!].map((each) => [each].flat().map(({ key, n }) => t(`settings.delete.${key}`, { n: n!.toLocaleString(locale.value) }, n!)))
  return t('settings.delete.what', { things: new Intl.ListFormat(locale.value).format(goes!), people: who![0] })
})

const { submit: save, busy: saving, done: saved, error: failed } = useSubmit(async () => {
  const { blob } = await pair.value.client.download(downloads.customers, { format: 'csv' })
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'customers.csv' })
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href))
})

const confirm = useConfirm()
async function ask(): Promise<void> {
  const gone = await confirm({
    title: t('settings.delete.title', { name: props.name }), text: what.value ?? t('settings.delete.all'), action: t('settings.delete.action'),
    danger: true, call: 'deleteWorkspace', type: props.name, run: () => pair.value.connection.call(calls.deleteWorkspace, {}, undefined),
  })
  if (gone) emit('deleted')
}
useAgentAction(deleteWorkspace, ask)
</script>

<template>
  <Card as="section" :title="t('settings.delete.heading')">
    <p class="what">{{ what ?? t('settings.delete.all') }}</p>
    <div class="ways">
      <Button :loading="saving" :done="saved" @click="save">{{ t('settings.delete.save') }}</Button>
      <Button variant="danger-quiet" data-action="deleteWorkspace" @click="ask">{{ t('settings.delete.action') }}</Button>
    </div>
    <p v-if="failed" class="failed" role="alert">{{ failed }}</p>
  </Card>
</template>

<style scoped>
.what { max-width: var(--ui-measure); color: var(--ui-ink-2); font-size: var(--ui-text-sm); text-wrap: pretty; }
.ways { display: flex; flex-wrap: wrap; justify-content: space-between; gap: var(--ui-space-3); margin-block-start: var(--ui-space-4); }
.failed { margin-block-start: var(--ui-space-2); color: var(--ui-danger); font-size: var(--ui-text-sm); }
</style>
