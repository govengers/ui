<script setup lang="ts">
// One record of the directory: its picture, its name, where it is, who to ask for. A card where its box has
// room for several side by side, a row on a phone. The name is the link and reaches over all of it; the
// letter and the sign lie above it.
import { ref } from 'vue'
import { RouterLink } from 'vue-router'
import Avatar from '../../ui/Avatar/Avatar.vue'
import { initialsOf, toneOf } from '../../ui/Avatar/initials'
import Badge from '../../ui/Badge/Badge.vue'
import Button from '../../ui/Button/Button.vue'
import Icon from '../../ui/Icon/Icon.vue'
import type { Entry } from './directory'

defineProps<{
  entry: Entry
  shape: 'place' | 'face'
  /** "Write to Hotel Kranichhof, orders@kranichhof.example": the mailbox is that of the record, whoever one asks for there. */
  writeLabel: string
}>()
/** The address of a picture that did not come: its place is that of the initials, until there is another one. */
const broken = ref<string | null>()
</script>

<template>
  <article class="entry" :data-shape="shape" :data-alone="entry.person ? undefined : ''">
    <div class="entry__picture" :data-tone="toneOf(entry.name)">
      <span v-if="!entry.picture || broken === entry.picture" class="entry__initials ui-display" aria-hidden="true">{{ initialsOf(entry.name) }}</span>
      <img v-else :key="entry.picture" :src="entry.picture" alt="" loading="lazy" decoding="async" @error="broken = entry.picture">
    </div>
    <div class="entry__words">
      <h3 class="entry__name"><RouterLink :to="entry.to" class="entry__link">{{ entry.name }}</RouterLink></h3>
      <p v-if="entry.line" class="entry__line">{{ entry.line }}</p>
      <!-- On a phone there is no foot: who one writes to stands here. -->
      <p v-if="entry.person" class="entry__line entry__ask">{{ entry.person.name }}</p>
    </div>
    <div class="entry__foot">
      <template v-if="entry.person">
        <Avatar :name="entry.person.name" :src="entry.person.picture ?? undefined" size="sm" aria-hidden="true" class="entry__face" />
        <span class="entry__person">{{ entry.person.name }}</span>
      </template>
      <Button v-if="entry.email" class="entry__write" variant="ghost" size="sm" :href="`mailto:${entry.email}`" :label="writeLabel"><template #icon><Icon name="mail" /></template></Button>
    </div>
    <component :is="entry.sign.to ? RouterLink : 'span'" v-if="entry.sign" v-bind="entry.sign.to ? { to: entry.sign.to } : {}" class="entry__sign">
      <span class="entry__ground"><Badge :variant="entry.sign.variant">{{ entry.sign.label }}</Badge></span>
    </component>
  </article>
</template>

<style scoped src="./DirectoryEntry.css"></style>
