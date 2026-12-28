<script setup lang="ts">
// The settings recipe with what this site can do beyond a project: every look of the collection is there
// to be worn. The parts stand beside their content where the look has no column of its own.
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import SettingsPage from '../../../../pages/SettingsPage/SettingsPage.vue'
import LookMark from '../../site/frame/LookMark.vue'
import { useSample } from '../sample'
import { markDeleted } from './session'

const router = useRouter()
const { look, looks, wear } = useSample()
const options = looks.map(({ preset }) => ({ value: preset, label: preset.charAt(0).toUpperCase() + preset.slice(1) }))
const sections = computed(() => (look.value.shell === 'top' ? 'list' : 'tabs'))

/** Marked by the press, worn when its files are here. */
const chosen = ref(look.value.preset)
watch(look, ({ preset }) => { chosen.value = preset })
function choose(preset: string): void {
  chosen.value = preset
  wear(preset)
}
function gone(): void {
  markDeleted()
  void router.replace({ name: 'deleted' })
}
</script>

<template>
  <SettingsPage :look="chosen" :looks="options" :sections="sections" @update:look="choose" @deleted="gone">
    <template #look="{ look: name }"><LookMark :look="looks.find(({ preset }) => preset === name)!" /></template>
  </SettingsPage>
</template>
