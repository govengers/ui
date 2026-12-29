// The guided minute (specification, part 6): from five late orders to none, through shortages, receiving, the
// hall and sales. The figures it shows on the way are held by story.mounted.test.ts.
import type { Story } from '../sample'
import { messages } from './messages'

const told = (key: keyof typeof messages.en.erp.story) => (): string => messages[document.documentElement.lang === 'de' ? 'de' : 'en'].erp.story[key]

export const story: Story = {
  goal: messages.en.erp.story.goal,
  steps: [
    { path: '/', target: { selector: '[data-page="shortages"] .ui-page-header' }, say: told('open'), look: true },
    // On a phone the list and the part are two steps, so these two say where they are. Once the fixes are picked the same button applies them: that is the next step, not this one.
    { path: '/?part=AC-650', target: { selector: '[data-page="shortages"] .ui-pane-foot [data-next]:not([data-action])' }, say: told('pick') },
    { target: { selector: '[data-page="shortages"] [data-action="applyFixes"]' }, say: told('apply') },
    { path: '/', target: { selector: '[data-row="CS-125"] .ui-item__press' }, say: told('castor') },
    { target: { selector: '[data-page="shortages"] .ui-pane-foot a[data-next]' }, say: told('delivery') },
    // This delivery and no other, and what it was for: whoever counts another truck, or too few of them, is not told that the order can start.
    { target: { selector: '[data-delivery="PO-3318"] [data-action="bookReceipt"]' }, say: told('bookIn') },
    { target: { selector: '[data-delivery="PO-3318"] [data-frees~="MO-2211"]' }, say: told('booked'), look: true },
    // The day says where a phone begins; the board has all of them.
    { path: '/production?day=2027-01-26', target: { selector: '[data-page="production.board"] .ui-action-bar [data-action="moveOperation"]' }, say: told('hall') },
    { path: '/sales/SO-4140', target: { selector: '[data-page="sales.detail"] [data-action="confirmSalesOrder"]' }, say: told('order') },
    { target: { selector: '[data-page="sales.detail"] .answer' }, say: told('end'), look: true },
  ],
}
