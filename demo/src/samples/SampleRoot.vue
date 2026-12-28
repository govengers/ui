<script setup lang="ts">
// The root of a sample's document: the view in its shell, the toasts, the story.
import { inject, type Component } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterView, useRoute } from 'vue-router'
import Toast from '../../../ui/Toast/Toast.vue'
import type { Sample } from './sample'
import SampleShell from './SampleShell.vue'
import type { StoryRun } from './story'
import StoryRunner from './StoryRunner.vue'

defineProps<{ sample: Sample; tour?: Component | undefined }>()
const route = useRoute()
const { t } = useI18n()
const story = inject<StoryRun | undefined>('story', undefined)
</script>

<template>
  <RouterView v-if="route.meta['bare']" />
  <component :is="sample.shell ?? SampleShell" v-else :nav="sample.navigation(t)" :title="typeof sample.company === 'string' ? sample.company : sample.company()">
    <RouterView />
  </component>
  <Toast />
  <StoryRunner v-if="story && sample.story" :run="story" :story="sample.story" :tour="tour" />
</template>
