// Where a run was opened: the way up leads back there, with whatever was open in it. From a link in a
// mail there is no such place, then it is the Desk.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter, type RouteLocationRaw } from 'vue-router'
import { areas, linkTo } from '../routes'

export function useCameFrom(): ComputedRef<{ to: RouteLocationRaw; label: string }> {
  const { t } = useI18n()
  const route = useRoute()
  const router = useRouter()
  return computed(() => {
    void route.fullPath // the state of the history is no ref; it changes together with the address
    const back = router.options.history.state['back']
    const place = typeof back === 'string' ? router.resolve(back) : undefined
    const area = areas.find(({ name }) => place?.matched.some((record) => record.name === name || record.meta['frame'] === name))
    return area === undefined ? { to: linkTo('desk')!, label: t('agents.nav.desk') } : { to: String(back), label: t(area.label) }
  })
}
