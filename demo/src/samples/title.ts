// The document title of a sample's views: "Orders - Ostermoor Coffee". A route names it with
// meta.title, a key of the messages or a function that tells it, with the parameters of the address in it
// ("Cycle {number}"); a record's page has none, its first heading is the title, and stays it when the
// record is renamed. Where something opens beside the record, the view says what it is about: `data-title` on it.
import { getCurrentScope, onScopeDispose, ref, watchEffect, type Ref } from 'vue'
import type { Router } from 'vue-router'
import type { Sample } from './sample'

export function followTitle(router: Router, sample: Pick<Sample, 'company'>, t: (key: string, named: Record<string, unknown>) => string): Readonly<Ref<string>> {
  const heading = ref('')
  const title = ref('')
  /** While a record is on its way its heading is a grey bar, which says "Loading" to a screen reader: no name yet. */
  const named = (h1: Element | null): string => (h1 === null || h1.querySelector('.ui-skeleton') ? '' : h1.textContent!.trim())
  const read = (): void => { heading.value = document.querySelector<HTMLElement>('[data-title]')?.dataset['title'] ?? named(document.querySelector('main h1, h1')) }
  const observer = new MutationObserver(read)
  observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributeFilter: ['data-title'] })
  if (getCurrentScope()) onScopeDispose(() => observer.disconnect())
  watchEffect(() => {
    const route = router.currentRoute.value
    const given = route.meta['title']
    const key: unknown = typeof given === 'function' ? given(route) : given
    const page = typeof key === 'string' ? t(key, route.params) : heading.value
    const company = typeof sample.company === 'string' ? sample.company : sample.company()
    title.value = [page, company].filter(Boolean).join(' - ')
    document.title = title.value
  })
  return title
}
