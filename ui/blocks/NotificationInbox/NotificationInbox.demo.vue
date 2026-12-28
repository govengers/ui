<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { uuidv7 } from '@/api/runtime'
import { calls, live, type Notification } from '@/fake/api'
import { engine } from '@/fake/live'
import Button from '../../Button/Button.vue'
import type { IconName } from '../../Icon/icons'
import type { NotificationSigns } from './inbox'
import InboxList from './InboxList.vue'
import NotificationInbox from './NotificationInbox.vue'

const icons: Partial<Record<Notification['kind'], IconName>> = { request: 'circle-question-mark', customer: 'building-complex', payment: 'credit-card', export: 'download' }
const signs = ({ kind, by, due }: Notification): NotificationSigns => ({ by: by === null ? undefined : { name: by }, icon: icons[kind], failed: kind === 'import', due })
const needsYou = ({ open }: Notification): boolean => open

// Here a row leads to a place on this page.
for (const { id, route } of engine.store.tables.notifications) if (route?.startsWith('/')) engine.store.update('notifications', id, { route: `#${route.slice(1)}` })

const arriving: Pick<Notification, 'title' | 'body' | 'kind' | 'by' | 'open'>[] = [
  { title: 'Order SO-10671 was paid', body: null, kind: 'payment', by: null, open: false },
  { title: 'Yusuf Demirci asks for a second delivery day', body: '“Klinikum Auental runs out of oat drink on Thursdays.”', kind: 'request', by: 'Yusuf Demirci', open: true },
  { title: 'The customer export is ready', body: null, kind: 'export', by: null, open: false },
]
let next = 0
function arrive(): void {
  engine.store.insert('notifications', { id: uuidv7(), route: '#orders', due: null, createdAt: new Date().toISOString(), readAt: null, ...arriving[next++ % arriving.length]! })
}
/** Somebody gave the answer: it no longer waits, and stands under its day. */
function answer(): void {
  const waiting = engine.store.tables.notifications.find(({ open }) => open)
  if (waiting) engine.store.update('notifications', waiting.id, { open: false })
}

// Open from the start on a wide screen, so that the list can be seen here; nobody asked for the focus.
const inbox = ref<{ open: () => void } | null>(null)
onMounted(() => setTimeout(() => {
  if (!matchMedia('(min-width: 48rem)').matches || !inbox.value) return
  inbox.value.open()
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
}, 300))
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
      <div class="happens">
        <Button size="sm" @click="arrive">Something new comes in</Button>
        <Button size="sm" @click="answer">A request is answered</Button>
      </div>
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
      <div class="panel"><InboxList :sections="[]" loading :actions="{ read: 'read' }" /></div>
      <div class="panel"><InboxList :sections="[]" error="The server does not answer." :actions="{ read: 'read' }" /></div>
    </div>
  </section>
</template>

<style scoped>
.scene, .bar { width: min(45rem, 90vw); }
.bar { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-3); padding: var(--ui-space-2) var(--ui-space-2) var(--ui-space-2) var(--ui-space-4); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-surface); }
.happens { display: flex; flex-direction: column; align-items: start; gap: var(--ui-space-2); margin-block-start: var(--ui-space-4); }
@media (min-width: 48rem) {
  .scene { min-height: 33rem; }
}
.states { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr)); align-items: start; gap: var(--ui-grid-gap); }
.panel { padding: var(--ui-space-2); border: var(--ui-border-width) solid var(--ui-raised-line); border-radius: var(--ui-radius-card); background: var(--ui-raised); }
</style>
