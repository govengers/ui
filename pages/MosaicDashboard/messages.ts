// Every string MosaicDashboard shows (D21), mounted under home.mosaic. A tile says one sentence in two parts:
// what is so, and what to know about it. Says.vue puts them together.
export const messages = {
  en: { home: { mosaic: {
    failed: 'Some of this could not be loaded.',
    more: '{n} more',
    toShip: {
      says: '{count} order to ship | {count} orders to ship', since: 'The first was paid {when}.', list: 'Orders to ship',
      row: '{number}, paid {when}', ship: 'Ship', shipOne: 'Ship {number}', shipped: '{number} shipped',
      none: 'Nothing to ship', noneRest: 'Everything that is paid is on its way.',
      noOrders: 'No orders yet', noOrdersRest: 'The first one stands here as soon as it is paid.', customers: 'Go to customers',
      contents: 'What goes into it', articles: '{n} more article | {n} more articles', then: 'Then', first: '{name}, take {number} first',
    },
    month: { says: 'No orders | {count} order | {count} orders', rest: 'so far in {month}. {before} had {count}.', restAlone: 'so far in {month}.', list: 'Orders this month', course: 'Orders per month, {count} so far in {month}' },
    arrivals: { says: '{count} new customer | {count} new customers', rest: 'in {month}.', list: 'New customers', none: 'No new customer', noneRest: 'in {month} so far.' },
    waiting: {
      says: '{sum} to come in', late: '{sum} of it is late.', onTime: 'None of it is late.', list: 'Orders waiting for payment',
      row: '{number}, due {when}', daysLate: '{count} day late | {count} days late', none: 'Nothing to come in', noneRest: 'Every order is paid.', blankRest: 'Orders waiting for payment will stand here.',
    },
    largest: { says: 'The largest customer | The {count} largest customers', rest: 'paid {sum} so far.', list: 'Largest customers', none: 'No customer has paid yet', noneRest: 'The largest ones will stand here.' },
  } } },
  de: { home: { mosaic: {
    failed: 'Einiges hier konnte nicht geladen werden.',
    more: '{n} weitere',
    toShip: {
      says: '{count} Bestellung zu versenden | {count} Bestellungen zu versenden', since: 'Die erste wurde {when} bezahlt.', list: 'Zu versendende Bestellungen',
      row: '{number}, {when} bezahlt', ship: 'Versenden', shipOne: '{number} versenden', shipped: '{number} versendet',
      none: 'Nichts zu versenden', noneRest: 'Alles, was bezahlt ist, ist unterwegs.',
      noOrders: 'Noch keine Bestellungen', noOrdersRest: 'Die erste steht hier, sobald sie bezahlt ist.', customers: 'Zu den Kunden',
      contents: 'Was hineinkommt', articles: '{n} weiterer Artikel | {n} weitere Artikel', then: 'Danach', first: '{name}, {number} vorziehen',
    },
    month: { says: 'Keine Bestellungen | {count} Bestellung | {count} Bestellungen', rest: 'bisher im {month}. Im {before} waren es {count}.', restAlone: 'bisher im {month}.', list: 'Bestellungen in diesem Monat', course: 'Bestellungen je Monat, {count} bisher im {month}' },
    arrivals: { says: '{count} neuer Kunde | {count} neue Kunden', rest: 'im {month}.', list: 'Neue Kunden', none: 'Kein neuer Kunde', noneRest: 'bisher im {month}.' },
    waiting: {
      says: '{sum} stehen aus', late: '{sum} davon sind überfällig.', onTime: 'Nichts davon ist überfällig.', list: 'Unbezahlte Bestellungen',
      row: '{number}, fällig {when}', daysLate: '{count} Tag überfällig | {count} Tage überfällig', none: 'Es steht nichts aus', noneRest: 'Jede Bestellung ist bezahlt.', blankRest: 'Bestellungen, die auf ihre Zahlung warten, werden hier stehen.',
    },
    largest: { says: 'Der größte Kunde | Die {count} größten Kunden', rest: 'zahlte bisher {sum}. | zahlten bisher {sum}.', list: 'Größte Kunden', none: 'Noch hat kein Kunde bezahlt', noneRest: 'Die größten werden hier stehen.' },
  } } },
}
