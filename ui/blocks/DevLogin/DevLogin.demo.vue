<script setup lang="ts">
import { ref } from 'vue'
import DevLogin from './DevLogin.vue'
import type { DevUser } from '../../session'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const people: DevUser[] = [
  { id: 'ada', name: 'Ada Winterfeld', description: 'Administrator' },
  { id: 'jonas', name: 'Jonas Behrendt', description: 'Roastery, may change orders' },
  { id: 'mirela', name: 'Mirela Popescu', description: 'Read only' },
  { id: 'nobody', name: 'Tom Aldous', description: 'New, nothing set up yet' },
]
const more: DevUser[] = [
  ...people,
  { id: 'linnea', name: 'Linnea Dahlgren', description: 'Purchasing, two suppliers' },
  { id: 'aleksandra', name: 'Aleksandra Wiśniewska-Kowalczyk', description: 'Support, may act as a customer of the northern region' },
  { id: 'yusuf', name: 'Yusuf Demirci', description: 'Dispatch' },
  { id: 'bo', name: 'Bo Li', description: 'Accounting, asks for a second factor' },
  { id: 'left', name: 'Henrike Olsson', description: 'Left the company, locked' },
  { id: 'agent', name: 'Order importer' },
]
const signedIn = ref<string>()
async function login(id: string): Promise<void> {
  signedIn.value = undefined
  await wait(900)
  if (id === 'left') throw new Error('POST /auth/dev/login answered 403: account_locked')
  signedIn.value = more.find((person) => person.id === id)?.name
}
const answer = (users: DevUser[]) => async (): Promise<DevUser[]> => {
  await wait(300)
  return users
}
const never = (): Promise<DevUser[]> => new Promise(() => undefined)
const failing = async (): Promise<DevUser[]> => {
  await wait(300)
  throw new Error('GET /auth/dev/users answered 502')
}
</script>

<template>
  <section>
    <h2>Pick who you are</h2>
    <DevLogin :users="answer(people)" :login="login" />
    <p class="note" role="status">{{ signedIn ? `Signed in as ${signedIn}.` : 'Nobody is signed in.' }}</p>
  </section>
  <section>
    <h2>Many users</h2>
    <DevLogin :users="answer(more)" :login="login" />
  </section>
  <section>
    <h2>The server is not there yet</h2>
    <DevLogin :users="failing" :login="login" />
  </section>
  <section>
    <h2>Asking who there is</h2>
    <DevLogin :users="never" :login="login" />
  </section>
</template>

<style scoped>
.note { margin-block-start: var(--ui-space-3); color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>
