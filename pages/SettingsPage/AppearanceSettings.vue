<script setup lang="ts">
// How the application looks to this person on this device. Nothing to save: every choice is worn at once
// by the page it is made on, which is the best preview there is.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Card from '../../ui/Card/Card.vue'
import Field from '../../ui/Field/Field.vue'
import RadioGroup from '../../ui/RadioGroup/RadioGroup.vue'
import SegmentedControl from '../../ui/SegmentedControl/SegmentedControl.vue'
import { useTheme, type Theme } from '../../ui/theme'
import ThemePicture from './ThemePicture.vue'
import { languageOf, languages } from './choices'

export interface LookOption { value: string; label: string }

defineProps<{
  looks?: readonly LookOption[] | undefined
  look?: string | undefined
  /** Where the application has its navigation: the pictures of the themes have it there, too. */
  nav?: 'bar' | 'column' | undefined
}>()
const emit = defineEmits<{ 'update:look': [look: string] }>()
defineSlots<{ look?(scope: { look: string }): unknown }>()

const { t, locale } = useI18n()
const { theme, density, motion } = useTheme()
const words = <Value extends string>(of: string, values: readonly Value[]) => values.map((value) => ({ value, label: t(`settings.appearance.${of}.${value}`) }))
const themes = computed(() => words('themes', ['auto', 'light', 'dark'] as const))
const densities = computed(() => words('densities', ['comfortable', 'compact'] as const))
const motions = computed(() => words('motions', ['system', 'reduced', 'full'] as const))
</script>

<template>
  <Card class="appearance" as="section" :title="t('settings.appearance.title')" :description="t('settings.appearance.what')">
    <div class="appearance__choices">
      <!-- First: who cannot read the others has to find it. -->
      <Field row group :label="t('settings.appearance.language')">
        <SegmentedControl :model-value="languageOf(locale)" name="locale" :options="languages" @update:model-value="locale = $event as 'en' | 'de'" />
      </Field>
      <Field v-if="looks && looks.length > 1" row group :label="t('settings.appearance.look')" :hint="t('settings.appearance.lookHint')">
        <RadioGroup layout="pictures" name="look" :options="looks" :model-value="look" @update:model-value="emit('update:look', String($event))">
          <template v-if="$slots.look" #extra="{ option }"><slot name="look" :look="String(option.value)" /></template>
        </RadioGroup>
      </Field>
      <Field row group :label="t('settings.appearance.theme')">
        <RadioGroup layout="pictures" name="theme" :options="themes" :model-value="theme" @update:model-value="theme = $event as Theme">
          <template #extra="{ option }"><ThemePicture :theme="option.value as Theme" :nav="nav" /></template>
        </RadioGroup>
      </Field>
      <Field row group :label="t('settings.appearance.density')" :hint="t('settings.appearance.densityHint')">
        <SegmentedControl v-model="density" name="density" :options="densities" />
      </Field>
      <Field row group :label="t('settings.appearance.motion')" :hint="t('settings.appearance.motionHint')">
        <SegmentedControl v-model="motion" name="motion" :options="motions" />
      </Field>
    </div>
  </Card>
</template>

<style scoped>
.appearance { max-width: var(--ui-content-max); }
/* The pictures lead: the words beside them take what they need, and eight looks stand four by four. */
.appearance__choices { --ui-field-label: 10rem; display: grid; gap: var(--ui-space-6); }
</style>
