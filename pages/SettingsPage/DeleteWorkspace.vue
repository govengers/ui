<script setup lang="ts">
// The way to delete everything: what goes, by name and number, the way to take it along first, and a
// question that wants the name of the company typed. Whoever may not do it reads who can.
import { computed, onScopeDispose } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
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

/** REPLACE: who may delete it. */
const me = useLive(live.me)
const mine = computed(() => me.data.value?.role === 'admin')
const admins = useLive(live.users, { filter: { where: { field: 'role', op: 'eq', value: 'admin' } }, limit: 3 })
const others = computed(() => t('settings.delete.others', { who: new Intl.ListFormat(locale.value, { type: 'disjunction' }).format((admins.data.value?.items ?? []).map(({ name }) => name)) }))

// REPLACE: what your workspace holds.
const customers = useLive(live.customers, { limit: 1 })
const orders = useLive(live.orders, { limit: 1 })
const users = useLive(live.users, { limit: 1 })
/** "90 customers and 617 orders", and what becomes of the 8 people. As long as a number is not here the sentence says "everything". */
const what = computed(() => {
  const all = [['customers', customers], ['orders', orders], ['people', users]] as const
  const counted = all.map(([key, read]) => ({ key, n: read.data.value?.total ?? NaN }))
  if (counted.some(({ n }) => Number.isNaN(n))) return t('settings.delete.all')
  const [people = '', ...things] = counted.filter(({ key, n }) => key === 'people' || n > 0).reverse().map(({ key, n }) => t(`settings.delete.${key}`, { n: n.toLocaleString(locale.value) }, n))
  return things.length > 0 ? t('settings.delete.what', { things: new Intl.ListFormat(locale.value).format(things.reverse()), people }) : t('settings.delete.empty', { people })
})

const { submit: save, busy: saving, done: saved, error: failed } = useSubmit(async () => {
  // All of what the sentence names, before one of them is handed over: half of it would look like everything.
  const { client } = pair.value
  const [customers, orders] = await Promise.all([client.download(downloads.customers, { format: 'csv' }), client.download(downloads.orders, { format: 'csv' })])
  for (const [name, { blob }] of Object.entries({ customers, orders })) {
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `${name}.csv` })
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href))
  }
})

const confirm = useConfirm()
/** While it runs Back waits: whoever has left would sit in an application whose workspace is gone. */
let deleting = false
onScopeDispose(useRouter().beforeEach(() => !deleting))
async function run(): Promise<void> {
  deleting = true
  await pair.value.connection.call(calls.deleteWorkspace, {}, undefined).finally(() => { deleting = false })
}
async function ask(): Promise<void> {
  if (!mine.value) throw new Error(others.value)
  const gone = await confirm({
    title: t('settings.delete.title', { name: props.name }), text: what.value, action: t('settings.delete.action'),
    danger: true, call: 'deleteWorkspace', type: props.name, run,
  })
  if (gone) emit('deleted')
}
useAgentAction(deleteWorkspace, ask)
</script>

<template>
  <Card v-if="mine || (me.data.value && admins.data.value)" as="section" :title="t('settings.delete.heading')">
    <p class="what">{{ mine ? what : others }}</p>
    <div v-if="mine" class="ways">
      <Button v-if="customers.data.value?.total !== 0" :loading="saving" :done="saved" @click="save">{{ t('settings.delete.save') }}</Button>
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
