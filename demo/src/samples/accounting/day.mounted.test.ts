// A working day across the views: the same count wherever it stands, every link to its record, Undo for
// what was done on another page, Back to the link one had followed.
import { describe, expect, test } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import { all, key, open, press, words } from './testing'

const areas = (root: ParentNode): Record<string, string> => Object.fromEntries(all(root, 'nav[aria-label] a').map((area) => /^(.*?) ?(\d*)$/.exec(words(area))!.slice(1)))
const tab = (root: ParentNode, name: string): string | undefined => all(root, 'main [role="tab"], main .ui-tabs a').map(words).find((label) => label.startsWith(name))
const main = (root: ParentNode): string => words(root.querySelector('main'))

describe('one application', () => {
  test('a count is the same in the areas, over the lists, in the return and in the reports, after every step', async () => {
    const { root, router } = await open()
    const go = async (to: string): Promise<void> => { await router.push(to); await settle(12) }
    const agree = async (lines: number, november: number, bills: number, unchecked: number): Promise<void> => {
      await go('/')
      expect(areas(root)).toMatchObject({ Bank: lines === 0 ? '' : String(lines), Bills: String(bills) })
      if (lines > 0) expect(tab(root, 'To reconcile')).toBe(`To reconcile ${lines}`)
      if (november > 0) expect(main(root)).toContain(`November 2026${november}VAT return due Thursday`)
      await go('/bills')
      expect(tab(root, 'To check')).toBe(`To check ${bills}`)
      await go('/vat/2026-11')
      expect(main(root)).toContain(november > 0 ? `${november} bank line` : 'Every bank line of November is reconciled')
      if (unchecked > 0) expect(main(root)).toContain(`${unchecked} bill`)
      await go('/reports')
      expect(main(root).includes('are missing here') || main(root).includes('is missing here')).toBe(november + unchecked > 0)
    }
    await agree(10, 5, 5, 1)
    await go('/')
    await press(all(root, 'button').find((each) => words(each).startsWith('Confirm 6 clear')))
    await agree(4, 2, 5, 1)
    await go('/bills?id=b11')
    await press(all(root, 'button').find((each) => words(each).startsWith('Approve and next')))
    await agree(4, 2, 4, 0)
    // Both are taken back from a page where neither was done.
    await key('z', { ctrlKey: true })
    await agree(4, 2, 5, 1)
    await key('z', { ctrlKey: true })
    await agree(10, 5, 5, 1)
  })

  test('every link of every view leads to a page that knows the record', async () => {
    const { root, router } = await open()
    const starts = ['/', '/?line=t15&tab=reconciled', '/?line=t32', '/invoices?tab=all&id=RE-2026-0186', '/invoices/RE-2026-0186', '/bills?id=r5', '/bills?id=b15', '/bills/pay', '/bills/all?id=b05', '/vat/2026-11', '/vat/2026-11?entry=e-r3', '/vat/2026-10', '/reports', '/reports/accounts', '/reports/accounts/1200?entry=e-t15']
    const links = new Map<string, { name: string; start: string }>()
    for (const start of starts) {
      await router.push(start)
      await settle(12)
      for (const link of all(root.ownerDocument, 'main a[href], dialog[open] a[href]')) links.set(link.getAttribute('href')!, { name: words(link), start })
    }
    expect(links.size).toBeGreaterThan(60)
    const lost: string[] = []
    for (const [href, { name, start }] of links) {
      await router.push(href)
      await settle(12)
      const page = words(root.ownerDocument.body)
      const number = /RE-\d{4}-\d{4}|[A-Z]+-\d{4,}|\b\d{4}\b/.exec(name)?.[0]
      if (router.currentRoute.value.matched.length === 0 || !root.querySelector('main [data-page]') || /There is no /.test(page) || (number && !page.includes(number))) lost.push(`${name} on ${start}: ${href}`)
    }
    expect(lost).toEqual([])
  }, 60_000)

  test('Back leads to the link one had followed, and the place in the list is kept', async () => {
    const { root, router } = await open('/vat/2026-11')
    const link = all(root, 'main a').find((each) => words(each) === 'Check it')!
    await press(link)
    expect(router.currentRoute.value.fullPath).toBe('/bills?id=b11')
    router.back()
    await settle(30)
    await new Promise((resolve) => setTimeout(resolve, 80))
    expect([router.currentRoute.value.fullPath, words(document.activeElement)]).toEqual(['/vat/2026-11', 'Check it'])
  })

  test('Back closes the record that was opened over a list and stays on the page', async () => {
    const { root, router } = await open('/reports')
    for (const list of ['/invoices', '/bills/all', '/bills/pay', '/reports/accounts/1200']) {
      await router.push(list)
      await settle(40)
      const drawer = (): Element | null => document.querySelector('.ui-detail-drawer__panel[open], .ui-detail-beside')
      await press(all(root, 'main tbody tr')[2])
      expect([list, drawer() !== null, router.currentRoute.value.fullPath === list]).toEqual([list, true, false])
      router.back()
      await settle(30)
      expect([router.currentRoute.value.fullPath, drawer()]).toEqual([list, null])
    }
  })

  test('every page has a title of its own', async () => {
    const { router } = await open()
    const titles: string[] = []
    for (const to of ['/', '/invoices', '/invoices/RE-2026-0187', '/invoices/new', '/bills', '/bills/pay', '/bills/all', '/vat/2026-11', '/reports', '/reports/accounts', '/reports/accounts/1200']) {
      await router.push(to)
      await settle(20)
      titles.push(document.title)
    }
    expect(titles).toEqual([
      'Bank', 'Invoices', 'RE-2026-0187', 'New invoice', 'Bills', 'Bills to pay', 'All bills',
      'VAT return, November 2026', 'Profit and loss, November 2026', 'Accounts, November 2026', '1200 Bank',
    ].map((title) => `${title} - Strazze`))
  })
})
