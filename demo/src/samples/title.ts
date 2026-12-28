// The document title of a sample's views: "Orders - Ostermoor Coffee". A route names it with
// meta.title; a record's page has none, its first heading is the title, and stays it when the
// record is renamed.
import { getCurrentScope, onScopeDispose, ref, watchEffect, type Ref } from 'vue'
import type { Router } from 'vue-router'
import type { Sample } from './sample'

export function followTitle(router: Router, sample: Pick<Sample, 'company'>, t: (key: string) => string): Readonly<Ref<string>> {
  const heading = ref('')
  const title = ref('')
  const read = (): void => { heading.value = document.querySelector('main h1, h1')?.textContent?.trim() ?? '' }
  const observer = new MutationObserver(read)
  observer.observe(document.body, { childList: true, subtree: true, characterData: true })
  if (getCurrentScope()) onScopeDispose(() => observer.disconnect())
  watchEffect(() => {
    const key = router.currentRoute.value.meta['title']
    const page = typeof key === 'string' ? t(key) : heading.value
    const company = typeof sample.company === 'string' ? sample.company : sample.company()
    title.value = [page, company].filter(Boolean).join(' - ')
    document.title = title.value
  })
  return title
}
