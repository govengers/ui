// The Bills view "To pay": what goes out today, and what is left on the account until wages are due.
const en = {
  caption: 'Bills to pay',
  column: { supplier: 'Supplier', number: 'Bill', due: 'Due', discount: 'Discount', payOn: 'Pay on', amount: 'EUR', day: 'Day', what: 'What' },
  hint: 'Tick the bills that go out.', dueOn: 'due {day}', goesOn: ', goes out {date}',
  dayOf: 'Pay {party} on', saves: '{amount} until {date}', lost: '{amount} lost', today: 'Today, {date}', onDue: 'When it is due, {date}', withDiscount: 'With the discount, {date}',
  order: 'Order payments', sum: '{n} bill | {n} bills', sumOf: '{n} of {all} bills',
  dialog: {
    title: 'Order {n} payment? | Order {n} payments?', from: 'From: {account}', caption: 'Payments', total: 'Together', order: 'Order {amount}',
  },
  ordered: { title: 'Ordered', cancel: 'Cancel', cancelAll: 'Cancel all', note: 'They leave the account on their day. Until then they can be cancelled.' },
  direct: {
    title: 'Goes out by itself',
    what: { wageTax: 'Wage tax for November', loan: 'Loan instalment', telephone: 'Internet and telephone', social: 'Social security', wages: 'Wages for December', rent: 'Workshop rent, January', vat: 'VAT for {month}', vatOpen: 'VAT for {month}, as the books stand now' },
  },
  cash: {
    title: 'On the account until {date}', now: 'Statement of {date}: {amount}', lowest: 'Lowest balance', on: 'on {date}, when {what} go out', onDay: 'on {date}', today: 'today', wages: 'wages and rent',
    count: 'Count open invoices when they are due', committed: 'What is committed', withInvoices: 'With open invoices', chart: 'Balance per day until {date}', by: 'Day',
    short: 'Unless invoices are paid, the account is {amount} short on {date}.', shortAnyway: 'Even with every invoice paid when it is due, the account is {amount} short on {date}.',
    overdue: '{amount} are overdue.', remind: 'Remind customers',
  },
  none: {
    title: 'No bill waits to be paid.', check: '{n} document still has to be checked. | {n} documents still have to be checked.', ordered: 'What was ordered goes out on its day.', all: 'Everything is checked and ordered.', toCheck: 'Check documents',
  },
  done: { ordered: '{n} payment ordered, {amount} | {n} payments ordered, {amount}', cancelled: '{n} order cancelled | {n} orders cancelled', moved: '{party} will be paid on {date}' },
  keys: { group: 'Payments', order: 'Order the ticked bills' },
}

const de: typeof en = {
  caption: 'Belege zu bezahlen',
  column: { supplier: 'Lieferant', number: 'Beleg', due: 'Fällig', discount: 'Skonto', payOn: 'Zahlen am', amount: 'EUR', day: 'Tag', what: 'Was' },
  hint: 'Hake an, was rausgeht.', dueOn: 'fällig {day}', goesOn: ', Zahlung {date}',
  dayOf: '{party} bezahlen am', saves: '{amount} bis {date}', lost: '{amount} verloren', today: 'Heute, {date}', onDue: 'Zur Fälligkeit, {date}', withDiscount: 'Mit Skonto, {date}',
  order: 'Zahlungen beauftragen', sum: '{n} Beleg | {n} Belege', sumOf: '{n} von {all} Belegen',
  dialog: {
    title: '{n} Zahlung beauftragen? | {n} Zahlungen beauftragen?', from: 'Von: {account}', caption: 'Zahlungen', total: 'Zusammen', order: '{amount} beauftragen',
  },
  ordered: { title: 'Beauftragt', cancel: 'Stornieren', cancelAll: 'Alle stornieren', note: 'Sie gehen an ihrem Tag vom Konto ab. Bis dahin lassen sie sich stornieren.' },
  direct: {
    title: 'Geht von selbst ab',
    what: { wageTax: 'Lohnsteuer November', loan: 'Rate des Darlehens', telephone: 'Internet und Telefon', social: 'Sozialversicherung', wages: 'Löhne Dezember', rent: 'Werkstattmiete Januar', vat: 'Umsatzsteuer {month}', vatOpen: 'Umsatzsteuer {month}, nach heutigem Stand' },
  },
  cash: {
    title: 'Auf dem Konto bis {date}', now: 'Kontoauszug vom {date}: {amount}', lowest: 'Niedrigster Kontostand', on: 'am {date}, wenn {what} abgehen', onDay: 'am {date}', today: 'heute', wages: 'Löhne und Miete',
    count: 'Offene Rechnungen zählen, wenn sie fällig sind', committed: 'Was feststeht', withInvoices: 'Mit offenen Rechnungen', chart: 'Kontostand je Tag bis {date}', by: 'Tag',
    short: 'Werden keine Rechnungen bezahlt, fehlen am {date} {amount}.', shortAnyway: 'Selbst wenn jede Rechnung pünktlich bezahlt wird, fehlen am {date} {amount}.',
    overdue: '{amount} sind überfällig.', remind: 'Kunden erinnern',
  },
  none: {
    title: 'Kein Beleg wartet auf eine Zahlung.', check: '{n} Beleg ist noch zu prüfen. | {n} Belege sind noch zu prüfen.', ordered: 'Was beauftragt ist, geht an seinem Tag ab.', all: 'Alles ist geprüft und beauftragt.', toCheck: 'Belege prüfen',
  },
  done: { ordered: '{n} Zahlung beauftragt, {amount} | {n} Zahlungen beauftragt, {amount}', cancelled: '{n} Auftrag storniert | {n} Aufträge storniert', moved: '{party} wird am {date} bezahlt' },
  keys: { group: 'Zahlungen', order: 'Angehakte Belege beauftragen' },
}

export const payTexts = { en, de }
