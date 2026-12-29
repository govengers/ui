<script setup lang="ts">
// The settings recipe with what this site can do beyond a project: every look of the collection is there
// to be worn. The parts stand beside their content where the look has no column of its own.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import SettingsPage from '../../../../pages/SettingsPage/SettingsPage.vue'
import { toast } from '../../../../ui/Toast/toast'
import LookMark from '../../site/frame/LookMark.vue'
import { useSample } from '../sample'
import { markDeleted } from './session'

const router = useRouter()
const { t } = useI18n({ useScope: 'global' })
const { look, looks, wear, missed } = useSample()
const nameOf = (preset: string): string => preset.charAt(0).toUpperCase() + preset.slice(1)
const options = looks.map(({ preset }) => ({ value: preset, label: nameOf(preset) }))
const sections = computed(() => (look.value.shell === 'top' ? 'list' : 'tabs'))

/** Marked by the press, worn when its files are here. */
const chosen = ref(look.value.preset)
watch(look, ({ preset }) => { chosen.value = preset })
// The one that is worn is marked again, and nobody wonders why nothing happened.
watch(missed, (name) => {
  if (name === undefined) return
  chosen.value = look.value.preset
  toast({ message: t('starter.lookMissed', { name: nameOf(name) }), variant: 'danger' })
})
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
