<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { releases } from '@/fake/changelog'
import Button from '../../Button/Button.vue'
import WhatsNew from './WhatsNew.vue'

/** The line somebody saw last; undefined before anybody came back. */
const away = ref<string>()
const visit = ref(0)
const all = ref(false)
function comeBack(seen: string): void {
  away.value = seen
  visit.value += 1
}
onMounted(() => comeBack('2.3'))
</script>

<template>
  <section>
    <h2>The first visit after an update</h2>
    <div class="page">
      <Button @click="comeBack('2.3')">Come back to version 2.4</Button>
      <WhatsNew v-if="away === '2.3'" :key="visit" version="2.4.1" :releases="releases" :read-seen="() => away" :write-seen="() => undefined">
        <template #picture>
          <div class="picture" aria-hidden="true">
            <span data-on>All <b>93</b></span><span>Overdue <b>6</b></span><span>Cafés in Hamburg <b>12</b></span>
          </div>
        </template>
      </WhatsNew>
    </div>
  </section>

  <section>
    <h2>Somebody who was away for two versions</h2>
    <Button @click="comeBack('2.1')">Come back after a holiday</Button>
    <WhatsNew v-if="away === '2.1'" :key="visit" version="2.4.1" :releases="releases" :read-seen="() => away" :write-seen="() => undefined" />
  </section>

  <section>
    <h2>Reading it again, from a menu</h2>
    <Button @click="all = true">What's new</Button>
    <WhatsNew v-model:open="all" version="2.4.1" :releases="releases" :read-seen="() => '2.4'" :to="{ hash: '#changelog' }" />
  </section>
</template>

<style scoped>
@media (min-width: 48rem) {
  .page { width: min(45rem, 90vw); min-height: 30rem; }
}
.picture { display: flex; justify-content: center; gap: var(--ui-space-2); padding: var(--ui-space-8) var(--ui-space-4); overflow: hidden; font-size: var(--ui-text-xs); white-space: nowrap; }
.picture span { padding: var(--ui-space-1) var(--ui-space-2); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-control); background: var(--ui-surface); color: var(--ui-ink-2); }
.picture span[data-on] { border-color: transparent; background: var(--ui-selected); color: var(--ui-on-selected); }
.picture b { margin-inline-start: var(--ui-space-1); color: var(--ui-muted); font-weight: var(--ui-weight-normal); }
</style>
