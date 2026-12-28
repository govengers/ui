// Whether the site is dark right now, by choice or by the system.
import { computed, ref } from 'vue'
import { theme } from '../../presets'

const system = matchMedia('(prefers-color-scheme: dark)')
const systemDark = ref(system.matches)
system.addEventListener('change', () => { systemDark.value = system.matches })
export const darkNow = computed(() => (theme.value === 'auto' ? systemDark.value : theme.value === 'dark'))
