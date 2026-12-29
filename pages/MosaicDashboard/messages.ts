// Every string MosaicDashboard shows (D21), mounted under home.mosaic. A tile says one sentence in two parts:
// what is so, and what to know about it. Says.vue puts them together.
export const messages = {
  en: { home: { mosaic: {
    failed: 'Some of this could not be loaded.', unread: 'The overview could not be loaded',
    all: 'All {n}',
    toShip: {
      says: '{count} order to ship | {count} orders to ship', since: 'The first was paid {when}.', list: 'Orders to ship',
      row: '{number}, paid {when}', ship: 'Mark as shipped', shipOne: 'Mark as shipped, {number}', shipped: '{number} shipped',
      none: 'Nothing to ship', noneRest: 'Everything that is paid is on its way.',
      noOrders: 'No orders yet', noOrdersRest: 'Paid orders appear here to be shipped. The first order starts with a customer.', customers: 'Go to customers',
      contents: 'What goes into it', articles: '{n} more article | {n} more articles', unread: 'What goes into it could not be loaded.', noStreet: 'There is no street to ship it to yet.', address: 'Add the address', gone: '{number} is not waiting any more: somebody else has shipped or changed it.', next: 'Next order', aside: 'Put it aside', then: 'Then', first: '{name}, take {number} first',
    },
    month: { says: 'No orders | {count} order | {count} orders', rest: 'so far in {month}. {before} had {count} by this day.', restAlone: 'so far in {month}.', list: 'Orders this month', course: 'Orders per month, {count} so far in {month}', running: '{month} so far' },
    arrivals: { says: '{count} new customer | {count} new customers', rest: 'in {month}.', list: 'New customers', newest: 'The newest {n}', none: 'No new customer', noneRest: 'in {month} so far.' },
    waiting: {
      says: '{sum} net to come in', late: '{sum} of it is late.', onTime: 'None of it is late.', noSum: 'What they come to could not be loaded.', list: 'Orders waiting for payment',
      row: '{number}, due {when}', daysLate: '{count} day late | {count} days late', none: 'Nothing to come in', noneRest: 'No order waits for its payment.',
    },
    largest: { says: 'The largest customer | The {count} largest customers', rest: 'paid {sum} net so far.', list: 'Largest customers', none: 'No customer has paid yet.', all: 'All customers by revenue' },
  } } },
  de: { home: { mosaic: {
    failed: 'Einiges hier konnte nicht geladen werden.', unread: 'Die Übersicht konnte nicht geladen werden',
    all: 'Alle {n}',
    toShip: {
      says: '{count} Bestellung zu versenden | {count} Bestellungen zu versenden', since: 'Die erste wurde {when} bezahlt.', list: 'Zu versendende Bestellungen',
      row: '{number}, {when} bezahlt', ship: 'Als versandt markieren', shipOne: 'Als versandt markieren, {number}', shipped: '{number} versendet',
      none: 'Nichts zu versenden', noneRest: 'Alles, was bezahlt ist, ist unterwegs.',
      noOrders: 'Noch keine Bestellungen', noOrdersRest: 'Bezahlte Bestellungen erscheinen hier zum Versenden. Die erste beginnt bei einem Kunden.', customers: 'Zu den Kunden',
      contents: 'Was hineinkommt', articles: '{n} weiterer Artikel | {n} weitere Artikel', unread: 'Was hineinkommt, konnte nicht geladen werden.', noStreet: 'Es gibt noch keine Straße, an die es gehen kann.', address: 'Adresse eintragen', gone: '{number} wartet nicht mehr: Jemand anderes hat sie verschickt oder geändert.', next: 'Nächste Bestellung', aside: 'Beiseitelegen', then: 'Danach', first: '{name}, {number} vorziehen',
    },
    month: { says: 'Keine Bestellungen | {count} Bestellung | {count} Bestellungen', rest: 'bisher im {month}. Im {before} waren es bis zu diesem Tag {count}.', restAlone: 'bisher im {month}.', list: 'Bestellungen in diesem Monat', course: 'Bestellungen je Monat, {count} bisher im {month}', running: '{month} bisher' },
    arrivals: { says: '{count} neuer Kunde | {count} neue Kunden', rest: 'im {month}.', list: 'Neue Kunden', newest: 'Die neuesten {n}', none: 'Kein neuer Kunde', noneRest: 'bisher im {month}.' },
    waiting: {
      says: '{sum} netto stehen aus', late: '{sum} davon sind überfällig.', onTime: 'Nichts davon ist überfällig.', noSum: 'Ihre Summe konnte nicht geladen werden.', list: 'Unbezahlte Bestellungen',
      row: '{number}, fällig {when}', daysLate: '{count} Tag überfällig | {count} Tage überfällig', none: 'Es steht nichts aus', noneRest: 'Keine Bestellung wartet auf Zahlung.',
    },
    largest: { says: 'Der größte Kunde | Die {count} größten Kunden', rest: 'zahlte bisher {sum} netto. | zahlten bisher {sum} netto.', list: 'Größte Kunden', none: 'Noch hat kein Kunde bezahlt.', all: 'Alle Kunden nach Umsatz' },
  } } },
}
