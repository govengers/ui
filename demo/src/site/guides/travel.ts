// How far things travel on this screen: base.css makes `--ui-motion` 0 for whoever asked for less
// motion, in the system or on this site, also while the page is open.
import { onMounted, ref, watch, type Ref } from 'vue'
import { look, motion } from '../appearance'
import { still } from '../screen'

export function useTravel(): Readonly<Ref<number>> {
  const travel = ref(1)
  const read = (): void => { travel.value = Number(getComputedStyle(document.documentElement).getPropertyValue('--ui-motion')) }
  onMounted(read)
  watch([look, motion, still], read, { flush: 'post' })
  return travel
}
