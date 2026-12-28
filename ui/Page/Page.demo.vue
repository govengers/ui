<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import AppShell, { type NavItem } from '../AppShell/AppShell.vue'
import Button from '../Button/Button.vue'
import Card from '../Card/Card.vue'
import Field from '../Field/Field.vue'
import Input from '../Input/Input.vue'
import NavList from '../NavList/NavList.vue'
import PageHeader from '../PageHeader/PageHeader.vue'
import Page from './Page.vue'

const nav: NavItem[] = [{ label: 'Orders', icon: 'list', to: { query: { area: 'orders' } } }, { label: 'Customers', icon: 'users', to: { query: {} } }]
const areas: NavItem[] = [{ label: 'Orders', icon: 'list', to: { query: { area: 'orders' } } }, { label: 'Messages', icon: 'mail', to: { query: {} } }]
const name = ref('Lindqvist Boats')
const city = ref('Bremen')

const messages = [
  { from: 'Bo Lindqvist', about: 'Fenders for the new pier', text: ['Can the eight fenders come with the ropes on Monday?', 'The crane is free from seven, later it gets tight.'] },
  { from: 'Aylin Demir', about: 'Invoice 2612-0147', text: ['The sum is right, the address is our old one.'] },
  { from: 'Tomasz Wrona', about: 'Steel for hall 3', text: ['We can deliver 40 profiles this year, the rest on 11.01.2027.'] },
]
const threads = messages.map((message, index) => ({ label: message.from, to: { query: { thread: String(index) } }, unread: index === 0 }))
const route = useRoute()
const open = computed(() => Number(route.query['thread'] ?? 0))
const message = computed(() => messages[open.value]!)
</script>

<template>
  <section>
    <h2>A form, narrow enough to read along, on the left edge of the list it came from</h2>
    <div class="frame">
      <div class="screen">
        <AppShell title="Harlow Supplies" :nav="nav">
          <Page width="content" data-page="customers.edit">
            <PageHeader title="Edit customer" back="/ui/Page" back-label="Customers" />
            <Card title="Address">
              <div class="fields">
                <Field label="Name"><Input v-model="name" name="name" /></Field>
                <Field label="City"><Input v-model="city" name="city" /></Field>
                <div><Button variant="primary">Save</Button></div>
              </div>
            </Card>
          </Page>
        </AppShell>
      </div>
    </div>
  </section>

  <section>
    <h2>Panes that scroll, on a page that does not</h2>
    <div class="frame">
      <div class="screen">
        <AppShell title="Harlow Supplies" :nav="areas" layout="top">
          <Page width="fill" data-page="messages.inbox" class="bare">
            <div class="panes">
              <div class="list"><NavList :entries="threads" label="Messages" :current="threads[open]" /></div>
              <article class="message">
                <h3>{{ message.about }}</h3>
                <p v-for="line in message.text" :key="line">{{ line }}</p>
              </article>
            </div>
          </Page>
        </AppShell>
      </div>
    </div>
  </section>
</template>

<style scoped>
.frame { --ui-shell-h: 30rem; height: 30rem; contain: layout paint; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-bg); }
.screen { height: 100%; overflow: auto; }
.fields { display: grid; gap: var(--ui-space-4); }
/* Panes that reach the edges. */
.bare { --ui-page-p: 0px; }
.panes { display: grid; grid-template-columns: minmax(12rem, 18rem) minmax(0, 1fr); }
.list, .message { overflow: auto; padding: var(--ui-space-4); }
.list { border-inline-end: var(--ui-border-width) solid var(--ui-divider); }
.message { padding: var(--ui-space-6); }
.message h3 { margin-block-end: var(--ui-space-3); font-size: var(--ui-text-xl); }
.message p { margin: 0 0 var(--ui-space-2); max-width: 60ch; }
@media (max-width: 40rem) { .panes { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); } .list { border-inline-end: 0; border-block-end: var(--ui-border-width) solid var(--ui-divider); } }
</style>
