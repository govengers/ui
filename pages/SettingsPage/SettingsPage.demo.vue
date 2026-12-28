<script setup lang="ts">
import { ref } from 'vue'
import SettingsPage from './SettingsPage.vue'
import Button from '../../ui/Button/Button.vue'
import EmptyState from '../../ui/EmptyState/EmptyState.vue'
import Toast from '../../ui/Toast/Toast.vue'

const deleted = ref(false)
</script>

<template>
  <!-- The demo stands in for the app shell: the toast host is mounted once, here. -->
  <Toast />
  <section>
    <h2>The company, and what a customer will read</h2>
    <div class="frame"><SettingsPage /></div>
  </section>
  <section>
    <h2>Choices that show at once</h2>
    <div class="frame"><SettingsPage tab="appearance" /></div>
  </section>
  <section>
    <h2>Emails, each switch saved for itself</h2>
    <div class="frame"><SettingsPage tab="mails" sections="tabs" /></div>
  </section>
  <section>
    <h2>The person</h2>
    <div class="frame"><SettingsPage tab="profile" sections="tabs" /></div>
  </section>
  <section>
    <h2>The end of a workspace</h2>
    <div class="frame">
      <EmptyState v-if="deleted" kind="not-found" title="The workspace is gone" description="An application signs out here, or leads to another workspace.">
        <template #action><Button @click="deleted = false">Back to the settings</Button></template>
      </EmptyState>
      <SettingsPage v-else sections="tabs" @deleted="deleted = true" />
    </div>
  </section>
</template>

<style scoped>
/* DemoPage spaces every demo <section>; a Card rendered as a section inside the page must not get that margin. */
.frame :deep(section) { margin-bottom: 0; }
.frame { background: var(--ui-bg); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); }
</style>
