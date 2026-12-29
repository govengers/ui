<script setup lang="ts">
// Who has to agree to the current version, who has it now, and how earlier ones were decided. Whoever
// waits for somebody can remind them here or give the step to another person.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import ApprovalRoute from '../../../../../ui/blocks/ApprovalRoute/ApprovalRoute.vue'
import Button from '../../../../../ui/Button/Button.vue'
import Disclosure from '../../../../../ui/Disclosure/Disclosure.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import ApprovePane from '../desk/ApprovePane.vue'
import { useRouteActs } from '../approvals/useRouteActs'
import { me, personOf } from '../model/people'
import { dayOf } from '../model/time'
import type { Id, Person } from '../model/types'
import HandOverDialog from '../parts/HandOverDialog.vue'
import OtherDocument from '../parts/OtherDocument.vue'
import { routeProps } from '../parts/route'
import { useWords } from '../words'
import type { DocumentData } from '../world'

const props = defineProps<{ data: DocumentData }>()
const emit = defineEmits<{ ask: []; shown: [] }>()
const { t } = useI18n()
const words = useWords()
const { remind, handOver } = useRouteActs()

/** The last one counts, unless it was taken back. */
const route = computed(() => (props.data.routes[0]?.state === 'withdrawn' ? undefined : props.data.routes[0]))
const earlier = computed(() => props.data.routes.filter((each) => each !== route.value))
const changes = computed(() => props.data.versions.find(({ number }) => number === route.value?.version)?.changes ?? null)
const canAsk = computed(() => props.data.document.trashedAt === null && !['inApproval', 'incoming', 'reading'].includes(props.data.document.state))

const personIn = (name: string): Person => route.value!.waiting.find((person) => person.name === name) ?? personOf(name)
const from = ref<Person>()
const handing = ref(false)
function hand(name: string): void {
  from.value = personIn(name)
  handing.value = true
}
const other = ref<{ id: Id; marked: string[] }>()
const beside = ref(false)
function openOther(id: Id, marked: string[]): void {
  other.value = { id, marked }
  beside.value = true
}
const lead = (id: Id, name: string, at: string): string => t(id === me ? 'documents.document.approval.askedOwn' : 'documents.document.approval.asked', { person: name, when: words.value.since(at) })
</script>

<template>
  <div class="approval">
    <!-- The same question as on the desk, with what was found out about it. -->
    <ApprovePane v-if="data.task" :item="data.task" within @open="openOther" @shown="emit('shown')" />
    <template v-else-if="route">
      <div class="asked">
        <!-- Somebody who is not on the route themselves has a line of their own in it. -->
        <p v-if="!routeProps(route).askedBy">{{ lead(route.askedBy, route.askedByName, route.at) }} <template v-if="route.version !== data.document.version">{{ t('documents.document.approval.version', { n: route.version }) }}</template></p>
        <p v-if="route.message" class="message"><q>{{ route.message }}</q></p>
        <RouterLink v-if="changes && changes.list.length > 0" :to="{ name: 'compare', params: { id: data.document.id }, query: { from: changes.from, to: changes.to } }">{{ t('documents.parts.changes.title', { n: changes.list.length, from: changes.from }, changes.list.length) }}</RouterLink>
      </div>
      <ApprovalRoute v-bind="routeProps(route)">
        <template v-if="route.state === 'open'" #actions="{ person }">
          <span class="acts">
            <Button size="sm" data-action="remindApprover" :disabled="route.remindedToday" @click="remind(route)">{{ t('documents.approvals.remind') }}</Button>
            <Button size="sm" variant="ghost" aria-haspopup="dialog" @click="hand(person.name)">{{ t('documents.approvals.handOver') }}</Button>
          </span>
        </template>
      </ApprovalRoute>
      <Button v-if="canAsk" class="again" data-action="askForApproval" @click="emit('ask')">{{ t(route.state === 'sentBack' ? 'documents.document.approval.askAgain' : 'documents.approvals.ask') }}</Button>
    </template>
    <EmptyState v-else :title="t('documents.document.approval.nobody')" :description="canAsk ? t('documents.document.approval.nobodyText') : undefined">
      <template v-if="canAsk" #action><Button data-action="askForApproval" @click="emit('ask')">{{ t('documents.approvals.ask') }}</Button></template>
    </EmptyState>
    <section v-if="earlier.length > 0">
      <h3>{{ t('documents.document.approval.earlier') }}</h3>
      <Disclosure v-for="old in earlier" :key="old.id" :label="t('documents.document.approval.earlierOf', { n: old.version, day: words.day(dayOf(old.at)) })" :hint="old.state === 'withdrawn' ? t('documents.document.approval.withdrawn') : undefined">
        <ApprovalRoute v-bind="routeProps(old)" />
      </Disclosure>
    </section>
    <HandOverDialog v-if="route && from" v-model="handing" :route="route" :from="from" :hand-over="(to, reason) => handOver(route!, from!, to, reason)" />
    <OtherDocument v-if="other" v-model="beside" :id="other.id" :title="data.names[other.id] ?? ''" :marked="other.marked" :against="data.document" />
  </div>
</template>

<style scoped>
.approval { display: grid; gap: var(--ui-space-5); }
.asked { display: grid; gap: var(--ui-space-2); color: var(--ui-ink-2); }
.asked p { margin: 0; text-wrap: pretty; }
.asked .message { color: var(--ui-ink); }
.asked a { justify-self: start; }
.again { justify-self: start; }
.acts { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
h3 { margin: 0 0 var(--ui-space-1); font-size: var(--ui-text-md); }
</style>
