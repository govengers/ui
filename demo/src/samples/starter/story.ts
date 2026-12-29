// A short round through the starter application: from the start page to an order that is paid.
import { isApple } from '../../../../ui/shortcuts'
import type { Story } from '../sample'
import { messages } from './messages'

/** In the language the page has by then. */
const told = (key: Exclude<keyof typeof messages.en.starter.story, 'goal'>) => (): string => {
  const german = document.documentElement.lang === 'de'
  return messages[german ? 'de' : 'en'].starter.story[key].replace('{keys}', isApple() ? '⌘ Z' : german ? 'Strg Z' : 'Ctrl Z')
}

/** The third step of the order is done; on a phone its steps are one line. */
const paid = '[data-page="orders.detail"] :is(.ui-steps__step:nth-child(3)[data-state="done"], .ui-steps__brief:has(.ui-steps__bar:nth-child(3)[data-state="done"]))'

export const story: Story = {
  goal: messages.en.starter.story.goal,
  steps: [
    { target: { selector: 'nav a[href*="/orders"]' }, say: told('open'), path: '/' },
    { target: { selector: '[data-page="orders.list"] nav a[href*="tab=open"]' }, say: told('tab'), path: '/orders' },
    // The way to the order, not the box that ticks its row; one that is late, also when somebody has sorted them.
    { target: { selector: '[data-page="orders.list"] tbody tr:has(.late) a[href*="/orders/"]' }, say: told('late') },
    { target: { selector: '[data-page="orders.detail"] [data-action="payOrders"]' }, say: told('pay') },
    // There only once the money is in: nobody reads that it worked while it did not.
    { target: { selector: paid }, say: () => told(matchMedia('(pointer: coarse)').matches ? 'paidByHand' : 'paid')(), look: true },
  ],
}
