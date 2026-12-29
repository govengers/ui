<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { uuidv7 } from '@/api/runtime'
import { calls, live, type Notification } from '@/fake/api'
import { engine } from '@/fake/live'
import Badge from '../../Badge/Badge.vue'
import Button from '../../Button/Button.vue'
import Card from '../../Card/Card.vue'
import DescriptionList from '../../DescriptionList/DescriptionList.vue'
import type { IconName } from '../../Icon/icons'
import { sectionsOf, type NotificationSigns } from './inbox'
import InboxList from './InboxList.vue'
import NotificationInbox from './NotificationInbox.vue'

const { t, locale } = useI18n()
const icons: Partial<Record<Notification['kind'], IconName>> = { request: 'circle-question-mark', customer: 'building-complex', payment: 'credit-card', export: 'download' }
const signs = ({ kind, by, due }: Notification): NotificationSigns => ({ by: by === null ? undefined : { name: by }, icon: icons[kind], failed: kind === 'import', due })
const needsYou = ({ open }: Notification): boolean => open

// Here a row leads to a place on this page.
for (const { id, route } of engine.store.tables.notifications) if (route?.startsWith('/')) engine.store.update('notifications', id, { route: `#${route.slice(1)}` })

/** No two of them say the same. */
const arriving: ((order: string, customer: string) => Pick<Notification, 'title' | 'body' | 'kind' | 'by' | 'open'>)[] = [
  (order) => ({ title: `Order ${order} was paid`, body: null, kind: 'payment', by: null, open: false }),
  (_, customer) => ({ title: 'Yusuf Demirci asks for a second delivery day', body: `“${customer} runs out of oat drink on Thursdays.”`, kind: 'request', by: 'Yusuf Demirci', open: true }),
  (order) => ({ title: `Order ${order} has left the roastery`, body: null, kind: 'export', by: null, open: false }),
]
let next = 0
function arrive(): void {
  const { orders, customers } = engine.store.tables
  const words = arriving[next % arriving.length]!(orders[orders.length - 1 - (next % orders.length)]!.number, customers[(next * 7) % customers.length]!.name)
  next += 1
  engine.store.insert('notifications', { id: uuidv7(), route: '#orders', due: null, createdAt: new Date().toISOString(), readAt: null, ...words })
}

// The page the first request leads to. The answer is given here, and settles it: the bell counts one less.
const asked = engine.store.tables.notifications.find(({ kind, due }) => kind === 'request' && due === null)!
const customer = engine.store.tables.customers.find(({ id }) => asked.route?.endsWith(id))?.name ?? ''
const held = ref(true)
function answer(release: boolean): void {
  held.value = !release
  engine.store.update('notifications', asked.id, { open: !release })
}
const facts = computed(() => [{ key: 'overdue', label: 'Overdue', value: '€384.20, for 9 days' }, { key: 'next', label: 'Next order', value: 'SO-10691, €612.75' }, { key: 'ships', label: 'Ships', value: held.value ? 'not yet' : 'today at 16:00' }])

// Open from the start on a wide screen, so that the list can be seen here; nobody asked for the focus.
const inbox = ref<{ open: () => void } | null>(null)
onMounted(() => setTimeout(() => {
  // Not under the hands of somebody who has begun already.
  if (!matchMedia('(min-width: 48rem)').matches || !inbox.value || document.activeElement !== document.body) return
  inbox.value.open()
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
}, 300))

// The list that could not be read: the next try takes a moment, and works.
const again = ref<'failed' | 'loading' | 'there'>('failed')
function retry(): void {
  again.value = 'loading'
  setTimeout(() => { again.value = 'there' }, 900)
}
const there = computed(() => sectionsOf(engine.store.tables.notifications.filter(({ readAt }) => readAt !== null).slice(0, 1).map((item) => ({ item, unread: false })), () => false, { locale: locale.value, t, at: new Date() }))
</script>

<template>
  <section>
    <h2>What waits for you, apart from what is only news</h2>
    <div class="scene">
      <div class="bar">
        <strong>Ostermoor Coffee</strong>
        <NotificationInbox
          ref="inbox"
          :target="live.notifications"
          :count="live.notificationCount"
          :needs-you="needsYou"
          :signs="signs"
          :mark-read="calls.markNotificationRead"
          :mark-unread="calls.markNotificationUnread"
          :mark-all-read="calls.markAllNotificationsRead"
          :to="{ hash: '#all' }"
        />
      </div>
      <Card class="record" :title="customer">
        <template #actions><Badge v-if="held" variant="warning">On hold</Badge></template>
        <DescriptionList :items="facts" :columns="1" />
        <template #footer><Button v-if="held" variant="primary" @click="answer(true)">Release</Button><Button v-else @click="answer(false)">Put on hold again</Button></template>
      </Card>
      <Button size="sm" variant="ghost" @click="arrive">Let something new come in</Button>
    </div>
  </section>

  <section>
    <h2>Only news: the bell counts what is unread</h2>
    <div class="bar">
      <strong>Ostermoor Coffee</strong>
      <NotificationInbox :target="live.notifications" :count="live.notificationCount" :mark-read="calls.markNotificationRead" :mark-all-read="calls.markAllNotificationsRead" />
    </div>
  </section>

  <section>
    <h2>Nothing there, not there yet, and not to be had</h2>
    <div class="states">
      <div class="panel"><InboxList :sections="[]" :actions="{ read: 'read' }" /></div>
      <div class="panel"><InboxList :sections="[]" loading signs :actions="{ read: 'read' }" /></div>
      <div class="panel"><InboxList :sections="again === 'there' ? there : []" :loading="again === 'loading'" :error="again === 'failed' ? 'The server does not answer.' : undefined" :actions="{ read: 'read' }" @retry="retry" /></div>
    </div>
  </section>
</template>

<style scoped>
.scene, .bar { width: min(45rem, 90vw); }
.bar { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-3); padding: var(--ui-space-2) var(--ui-space-2) var(--ui-space-2) var(--ui-space-4); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-surface); }
.record { max-width: 18rem; margin-block: var(--ui-space-4) var(--ui-space-2); }
@media (min-width: 48rem) {
  .scene { min-height: 33rem; }
}
.states { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr)); align-items: start; gap: var(--ui-grid-gap); }
.panel { padding: var(--ui-space-2); border: var(--ui-border-width) solid var(--ui-raised-line); border-radius: var(--ui-radius-card); background: var(--ui-raised); }
</style>
