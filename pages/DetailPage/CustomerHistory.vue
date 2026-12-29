<script lang="ts">
/** The notes that were begun, by customer; whoever signs in after somebody has a connection of their own, and none of these. */
const drafts = new WeakMap<object, Map<string, string>>()
</script>

<script setup lang="ts">
// CustomerHistory: what colleagues wrote down and changed, the newest first, and over it the field for the next
// note. What became of an order is told by the order.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { idempotencyKey } from '@/api/runtime'
import { useLive, useLiveConnection } from '@/api/vue'
// In a project: import { calls, live, type CustomerEvent, type CustomerStatus, type User } from '@/api/api'
import { calls, live, type CustomerEvent, type CustomerStatus, type User } from '@/fake/api'
import Button from '../../ui/Button/Button.vue'
import Card from '../../ui/Card/Card.vue'
import Field from '../../ui/Field/Field.vue'
import Textarea from '../../ui/Textarea/Textarea.vue'
import { toast } from '../../ui/Toast/toast'
import Activity from '../../ui/blocks/Activity/Activity.vue'
import type { ActivityEntry } from '../../ui/blocks/Activity/activity'
import { formatCountry } from '../../ui/format'
import { errorText, useSubmit } from '../../ui/submit'
import { useUndo } from '../../ui/undo'
import { useBeside } from './own'

/** `seen`: whose name stands over the page. On the way to the next one it is the one before, until the record is there, and what is written belongs to them. */
const props = defineProps<{ id: string; seen: string; users: readonly User[] }>()
const { t, locale } = useI18n({ useScope: 'global' })
const connection = useLiveConnection()
const router = useRouter()

const page = 8
const limit = ref(page)
const read = useLive(live.customerHistory, () => ({ id: props.id, limit: String(limit.value) }))
const { data, error, loading } = useBeside(read, () => props.id, () => props.seen)
const { retry } = read

// What was begun stays with its customer, also while somebody looks something up in an order.
const begun = (): Map<string, string> => drafts.get(connection.value) ?? drafts.set(connection.value, new Map()).get(connection.value)!
const draftOf = (id: string): string => begun().get(id) ?? ''
const keep = (id: string, said: string): void => void begun().set(id, said)
const text = ref(draftOf(props.seen))
watch(text, said => keep(props.seen, said), { flush: 'sync' })
/** What was written on while it went out stays. */
function sent(id: string, said: string): void {
  if (draftOf(id) !== said) return
  keep(id, '')
  if (id === props.seen) text.value = ''
}
/** The note that went out without an answer: sent once more it has the same key, and stands there once. */
let unanswered: { about: string; key: string } | undefined
const { change } = useUndo()
const { form, busy, error: refused, errors, clear } = useSubmit(async (signal) => {
  const id = props.seen
  const said = text.value
  const about = JSON.stringify([id, said])
  if (unanswered?.about !== about) unanswered = { about, key: idempotencyKey() }
  let options: { idempotencyKey?: string } = { idempotencyKey: unanswered.key }
  try {
    await change({
      text: t('customers.detail.history.done'), onFailure: 'throw',
      do: async () => {
        const answer = await connection.value.call(calls.addCustomerNote, { id }, { text: said }, options)
        // Done again after an undo it is another note.
        options = {}
        unanswered = undefined
        return answer
      },
      undo: ({ undo }) => connection.value.call(calls.undo, {}, { undo }),
    })
  } catch (failure) {
    if (!signal.aborted) throw failure
    // Its field is not on the screen any more.
    toast({ message: t('customers.detail.history.failed'), variant: 'danger', action: { label: t('customers.detail.history.back'), run: () => void router.push({ name: 'customers.detail', params: { id } }) } })
    return
  }
  sent(id, said)
})
watch(() => props.id, () => { limit.value = page })
watch(() => props.seen, (id) => { clear(); text.value = draftOf(id) }, { flush: 'sync' })

const valueOf = (field: string, value: string): string =>
  value === '' ? '' : field === 'status' ? t(`customers.detail.status.${value}`) : field === 'country' ? formatCountry(value, locale.value) : field === 'owner' ? props.users.find(({ id }) => id === value)?.name ?? value : value
const became = (status: CustomerStatus) => t(`customers.detail.history.${({ onHold: 'toOnHold', churned: 'toChurned', active: 'toActive' } as const)[status]}`)

function entryOf({ id, at, by, kind, changes, text: said }: CustomerEvent): ActivityEntry {
  const picture = props.users.find(({ name }) => name === by)?.avatar ?? undefined
  const status = changes.find(({ field }) => field === 'status')
  return {
    id, at, ...(by !== null && { by: { name: by, src: picture } }), ...(said && { text: said }),
    what: status ? became(status.to as CustomerStatus) : t(`customers.detail.history.${kind}`),
    // A new status says it in its sentence.
    ...(!status && changes.length > 0 && { changes: changes.map(({ field, from, to }) => ({ field: t(`customers.detail.details.${field}`), from: valueOf(field, from), to: valueOf(field, to) })) }),
  }
}
const entries = computed(() => (data.value?.items ?? []).map(entryOf))
</script>

<template>
  <Card :title="t('customers.detail.history.title')" as="section">
    <div class="history">
      <form class="note" v-bind="form">
        <Field :label="t('customers.detail.history.label')" hide-label :error="errors['text'] ?? refused"><Textarea v-model="text" name="text" :rows="1" :placeholder="t('customers.detail.history.write')" /></Field>
        <Button v-if="text.trim() !== ''" type="submit" data-action="addCustomerNote" :loading="busy">{{ t('customers.detail.history.add') }}</Button>
      </form>
      <Activity :entries="entries" order="newest" :limit="limit" :older="data ? data.total - data.items.length : 0" :loading="loading" :error="error && errorText(error, t)" :label="t('customers.detail.history.title')"
        @older="limit += 20" @retry="retry" />
    </div>
  </Card>
</template>

<style scoped>
/* The field ends where the times under it end (Activity). */
.history { max-width: 40rem; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-5); }
.note { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-2); justify-items: start; }
.note > :first-child { width: 100%; }
@media print { .note { display: none; } }
</style>
