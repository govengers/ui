<script setup lang="ts">
import { onMounted, reactive, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Avatar from '../Avatar/Avatar.vue'
import Button from '../Button/Button.vue'
import { formatCurrency, formatDate } from '../format'
import Icon from '../Icon/Icon.vue'
import Skeleton from '../Skeleton/Skeleton.vue'
import HoverCard from './HoverCard.vue'

const { locale } = useI18n()

interface Person { name: string; role: string; status: 'online' | 'busy' | 'offline'; now: string }
const nele: Person = { name: 'Nele Voss', role: 'Accounts', status: 'online', now: 'Here, 10:42 in Hamburg' }
const kofi: Person = { name: 'Kofi Mensah', role: 'Warehouse lead', status: 'busy', now: 'In a call until 11:00, 09:42 in Accra' }
const mara: Person = { name: 'Mara Lindqvist', role: 'Sales', status: 'offline', now: 'Away since yesterday, 10:42 in Gothenburg' }
const messages = [
  { from: nele, at: '10:31', text: 'Harbour Books paid the December invoice. I closed the reminder.' },
  { from: kofi, at: '10:36', text: 'Good. Their next order can go out on Tuesday then.' },
  { from: mara, at: '10:40', text: 'I tell them this afternoon.' },
  { from: nele, at: '10:41', text: 'Then ask who signs for them now. The last note came back without a name.' },
  { from: kofi, at: '10:42', text: 'It was the driver. I have the picture of it.' },
]

// What a customer's card shows is loaded when it opens, and kept.
interface Customer { contact: string; open: number; last: string }
const customers = reactive<Record<string, Customer>>({})
const facts: Record<string, Customer> = {
  'Harbour Books': { contact: 'Ines Duarte', open: 184250, last: '2026-12-18' },
  'Tidewater Tools': { contact: 'Jonas Reuter', open: 0, last: '2026-11-04' },
}
const shelf = [['Half of the shelf goes to', 'Harbour Books'], [', the other half to', 'Tidewater Tools']] as const
function load(name: string): void {
  setTimeout(() => { customers[name] = facts[name]! }, 900)
}

// One stands open from the start, over what was said before.
const cards = useTemplateRef<InstanceType<typeof HoverCard>[]>('cards')
onMounted(() => cards.value?.[3]?.show())
const said = ref('')
/** The page behind a link, as far as this one has room for it. */
const visited = ref<string>()
const addressOf = (name: string): string => name.toLowerCase().replace(' ', '-')
function visit(name: string): void {
  load(name)
  visited.value = name
}
/** With Ctrl or Cmd the browser opens another tab, and nothing changes here. */
function follow(event: MouseEvent, name: string): void {
  if (!event.ctrlKey && !event.metaKey && !event.shiftKey) visit(name)
}
// In a tab of its own, or later, the address leads to the same facts.
onMounted(() => {
  const here = Object.keys(facts).find((name) => `#${addressOf(name)}` === location.hash)
  if (here) visit(here)
})
</script>

<template>
  <section>
    <h2>Who wrote a message</h2>
    <ol class="messages">
      <li v-for="message in messages" :key="message.at">
        <Avatar :name="message.from.name" aria-hidden="true" />
        <div>
          <p class="line">
            <HoverCard ref="cards" :label="message.from.name" placement="top">
              <button type="button" class="name">{{ message.from.name }}</button>
              <template #card="{ close }">
                <div class="person">
                  <Avatar :name="message.from.name" :status="message.from.status" size="lg" aria-hidden="true" />
                  <div>
                    <strong>{{ message.from.name }}</strong>
                    <p>{{ message.from.role }}</p>
                    <p>{{ message.from.now }}</p>
                  </div>
                </div>
                <div class="actions">
                  <Button size="sm" data-action="openDirect" @click="said = `A conversation with ${message.from.name} is open`; close()">Message<template #icon><Icon name="message-square" size="sm" /></template></Button>
                  <Button size="sm" data-action="call" :disabled="message.from.status === 'offline'" @click="said = `Calling ${message.from.name}`; close()">Call<template #icon><Icon name="phone" size="sm" /></template></Button>
                </div>
              </template>
            </HoverCard>
            <time>{{ message.at }}</time>
          </p>
          <p>{{ message.text }}</p>
        </div>
      </li>
    </ol>
    <p class="said" role="status">{{ said }}</p>
  </section>
  <section>
    <h2>Customers in a sentence</h2>
    <p class="text">
      <template v-for="[before, name] in shelf" :key="name">
        {{ before }}
        <HoverCard :label="name" @open="load(name)">
          <a :href="`#${addressOf(name)}`" @click="follow($event, name)">{{ name }}</a>
          <template #card>
            <strong>{{ name }}</strong>
            <Skeleton :loading="!customers[name]">
              <template #shape><Skeleton :lines="3" /></template>
              <dl v-if="customers[name]" class="facts">
                <div><dt>Contact</dt><dd>{{ customers[name].contact }}</dd></div>
                <div><dt>Still open</dt><dd>{{ customers[name].open ? formatCurrency(customers[name].open / 100, locale, 'EUR') : 'Nothing' }}</dd></div>
                <div><dt>Last order</dt><dd>{{ formatDate(customers[name].last, locale) }}</dd></div>
              </dl>
            </Skeleton>
          </template>
        </HoverCard>
      </template>.
    </p>
    <!-- Where the link leads: under a finger, which has no card, the facts are here. -->
    <article v-if="visited && customers[visited]" :id="addressOf(visited)" class="page" role="status">
      <h3>{{ visited }}</h3>
      <dl class="facts">
        <div><dt>Contact</dt><dd>{{ customers[visited]!.contact }}</dd></div>
        <div><dt>Still open</dt><dd>{{ customers[visited]!.open ? formatCurrency(customers[visited]!.open / 100, locale, 'EUR') : 'Nothing' }}</dd></div>
        <div><dt>Last order</dt><dd>{{ formatDate(customers[visited]!.last, locale) }}</dd></div>
      </dl>
    </article>
  </section>
</template>

<style scoped>
.messages { display: grid; gap: var(--ui-space-5); max-width: 40rem; margin: 0; padding: 0; list-style: none; }
.messages li { display: flex; gap: var(--ui-space-3); }
.messages p, .person p, .text { margin: 0; }
.line { display: flex; align-items: baseline; gap: var(--ui-space-2); }
.line time { color: var(--ui-ink-2); font-size: var(--ui-text-xs); }
.name { padding: 0; background: none; border: 0; color: var(--ui-ink); font: inherit; font-weight: var(--ui-weight-semibold); }
.person { display: flex; gap: var(--ui-space-3); }
/* A long name breaks in the card. */
.person > div, .facts dd { min-width: 0; overflow-wrap: anywhere; }
.person strong { font-size: var(--ui-text-md); }
.person p { color: var(--ui-ink-2); }
.actions { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); margin-block-start: var(--ui-space-4); }
.text { max-width: var(--ui-measure); }
.said { min-height: 1lh; margin: var(--ui-space-4) 0 0; color: var(--ui-ink-2); }
.page { max-width: 20rem; margin-block-start: var(--ui-space-4); }
.page h3 { margin: 0; font-size: var(--ui-text-md); }
.facts { display: grid; gap: var(--ui-space-1); margin: var(--ui-space-2) 0 0; }
.facts div { display: flex; justify-content: space-between; gap: var(--ui-space-6); }
.facts dt { color: var(--ui-ink-2); }
.facts dd { margin: 0; font-variant-numeric: tabular-nums; }
/* A finger's height, without moving the line, and a line that says that there is something behind the name. */
@media (pointer: coarse) { .name { min-width: var(--ui-touch-min); min-height: var(--ui-touch-min); margin-block: calc((1lh - var(--ui-touch-min)) / 2); text-align: start; text-decoration: underline var(--ui-border-strong); text-underline-offset: 0.2em; } }
@media (hover: hover) {
  .name:hover { text-decoration: underline; text-underline-offset: 0.2em; }
}
/* Whose card it is, as long as it stands there. */
.line:has([role="dialog"]) .name { text-decoration: underline 2px; text-underline-offset: 0.2em; }
</style>
