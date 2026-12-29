<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import InWorld from '@/fake/InWorld.vue'
import { starter } from '@/fake/starter'
import { theatre, type TheatrePerson } from '@/fake/theatre'
import { formatDateTime } from '../../ui/format'
import Directory from './Directory.vue'
import { directoryOf } from './directory'

/** Another list on the same page: faces instead of houses, under departments instead of letters. */
const people = directoryOf({
  page: 'theatre.people',
  list: theatre.live.people,
  sort: ['department', 'name'],
  groupOf: (person: TheatrePerson) => person.department,
  shape: 'face',
  entry: (person: TheatrePerson, t, locale) => ({
    name: person.name,
    to: `/people/${person.id}`,
    line: person.job,
    picture: person.picture,
    email: person.email,
    sign: person.backAt ? { label: t('theatre.people.back', { date: formatDateTime(person.backAt, locale, { day: 'numeric', month: 'short' }) }) } : undefined,
  }),
})
useI18n({
  useScope: 'global',
  messages: {
    en: { theatre: { people: { title: 'People', search: 'Search by name or job', noun: 'person | people', letters: 'Jump to a department', write: 'Write to {name}, {address}', opens: 'opens {name}', failed: 'The people did not load', back: 'Back {date}', firstUse: 'Nobody here yet', firstUseHint: 'Everybody who works at the theatre stands here.' } } },
    de: { theatre: { people: { title: 'Menschen', search: 'Name oder Beruf suchen', noun: 'Person | Personen', letters: 'Zu einer Abteilung springen', write: 'An {name} schreiben, {address}', opens: 'öffnet {name}', failed: 'Die Menschen konnten nicht geladen werden', back: 'Zurück {date}', firstUse: 'Noch niemand da', firstUseHint: 'Hier steht jeder, der am Theater arbeitet.' } } },
  },
})
</script>

<template>
  <section>
    <h2>Finding a customer by the look of the place</h2>
    <div class="frame"><Directory /></div>
  </section>
  <section>
    <h2>Finding a colleague by face, under the department</h2>
    <div class="frame"><InWorld :world="theatre"><Directory :of="people" /></InWorld></div>
  </section>
  <section>
    <h2>Adding the very first customer</h2>
    <div class="frame"><InWorld :world="starter" show="empty"><Directory /></InWorld></div>
  </section>
  <section>
    <h2>While the customers load</h2>
    <div class="frame"><InWorld :world="starter" show="loading"><Directory /></InWorld></div>
  </section>
  <section>
    <h2>When the server does not answer</h2>
    <div class="frame"><InWorld :world="starter" show="error"><Directory /></InWorld></div>
  </section>
</template>

<style scoped>
/* A demo spaces every section of its own; those inside the page keep theirs. */
.frame :deep(section) { margin-bottom: 0; }
.frame { background: var(--ui-bg); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); overflow: clip; }
</style>
