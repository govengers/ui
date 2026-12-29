// Every string the customer detail page shows (D21), mounted by DetailPage.vue under customers.detail.
export const messages = {
  en: {
    customers: {
      detail: {
        title: 'Customer',
        back: 'Customers',
        toList: 'Back to customers',
        since: 'Customer since {date}',
        sinceActive: 'Active customer since {date}',
        notFound: 'This customer does not exist',
        notFoundHint: 'It may have been deleted, or the link is wrong.',
        delete: 'Delete customer',
        deleteTitle: 'Delete {name}?',
        deleteText: 'The history goes with it. Nobody can bring it back. | One order and the history go with it. Nobody can bring them back. | {n} orders and the history go with it. Nobody can bring them back.',
        deleteAll: 'All their orders and the history go with them. Nobody can bring them back.',
        deleted: '{name} deleted',
        status: { active: 'Active', onHold: 'On hold', churned: 'Churned' },
        to: { onHold: 'Put on hold', churned: 'Mark as churned', active: 'Take off hold', again: 'Reactivate' },
        did: { onHold: '{name} is on hold', churned: '{name} is marked as churned', active: '{name} is active again' },
        ask: {
          onHold: 'Put {name} on hold?', onHoldText: 'Nothing is shipped to them until somebody takes them off hold.', onHoldNot: '{name} was not put on hold',
          churned: 'Mark {name} as churned?', churnedText: 'They stay in the list with everything that was ordered, and nobody is reminded of them any more.', offHold: 'They are not on hold any more then: what they have paid can be shipped.', churnedNot: '{name} was not marked as churned',
          why: 'Why', whyHint: 'Everybody who opens the customer reads it.',
        },
        figures: {
          waiting: 'To be paid, net', noneWaiting: 'Nothing is due', waitingOrders: 'One order, in time | {n} orders, in time', late: 'One order, {days} late | {n} orders, the oldest {days} late',
          revenue: 'Revenue so far, net', recent: '{amount} in the last 90 days', none: 'No order was paid yet',
          course: 'Revenue per month from {from} to {to}: in {n} of {of} months they ordered something that is paid by now, the most in {best} with {amount}', running: '{month} so far',
        },
        orders: {
          title: 'Orders', all: 'All {n} orders', left: '{n} of them draft or cancelled, not in the sum', every: 'All orders', uncounted: 'What all orders come to could not be read.', before: '{n} earlier order | {n} earlier orders', empty: 'No orders yet', number: 'Order', placed: 'Placed', state: 'Status', total: 'Net total', late: 'Late',
          status: { draft: 'Draft', open: 'Unpaid', paid: 'To ship', shipped: 'Shipped', cancelled: 'Cancelled' },
        },
        order: {
          new: 'New order', title: 'New order for {name}', text: 'Like {number} of {date}. Change what is different this time.', first: 'What do they need?', whose: 'Whose order is it? What they had last time is filled in.', find: 'Find a customer', lastFailed: 'Their last order could not be read.', newerFailed: 'Whether there is a newer order could not be read.',
          kept: 'One quantity is from the customer you picked before. | {n} quantities are from the customer you picked before.', takeOut: 'Take out', lost: 'The new order was not created.',
          total: 'Net total | One article, {pieces} in all, net | {n} articles, {pieces} in all, net', create: 'Create draft', created: 'Draft {number} is there', open: 'Open', nothing: 'Say how many of at least one article.',
        },
        details: {
          title: 'Details', edit: 'Edit', name: 'Company', picture: 'Picture of the place', pictureAdd: 'Add a picture', pictureChange: 'Change picture', pictureWrong: 'This has to be a JPG or PNG of 5 MB at most.', contact: 'Contact', phone: 'Phone', noPhone: 'No number yet', email: 'Email', address: 'Address', street: 'Street', postalCode: 'Postal code', city: 'City', country: 'Country',
          owner: 'Owner', tags: 'Tags', note: 'Note', noteHint: 'What everybody has to know before they call.', reason: 'Reason', reasonHint: 'Why they are on hold or have left. It stands at the top of their page.', saved: 'Saved',
        },
        history: {
          title: 'Activity', write: 'What came of the call, the visit, the mail?', label: 'Note', add: 'Add note', done: 'Note added', failed: 'Your note was not added. It still stands where you wrote it.', back: 'Go there',
          added: 'added this customer', changed: 'changed the details', noted: 'wrote',
          toOnHold: 'put them on hold', toChurned: 'marked them as churned', toActive: 'made them active again',
        },
      },
    },
  },
  de: {
    customers: {
      detail: {
        title: 'Kunde',
        back: 'Kunden',
        toList: 'Zurück zu den Kunden',
        since: 'Kunde seit {date}',
        sinceActive: 'Aktiver Kunde seit {date}',
        notFound: 'Diesen Kunden gibt es nicht',
        notFoundHint: 'Er wurde vielleicht gelöscht, oder der Link ist falsch.',
        delete: 'Kunde löschen',
        deleteTitle: '{name} löschen?',
        deleteText: 'Der Verlauf geht mit. Niemand kann ihn zurückholen. | Eine Bestellung und der Verlauf gehen mit. Niemand kann sie zurückholen. | {n} Bestellungen und der Verlauf gehen mit. Niemand kann sie zurückholen.',
        deleteAll: 'Alle Bestellungen und der Verlauf gehen mit. Niemand kann sie zurückholen.',
        deleted: '{name} gelöscht',
        status: { active: 'Aktiv', onHold: 'Pausiert', churned: 'Abgewandert' },
        to: { onHold: 'Pausieren', churned: 'Als abgewandert markieren', active: 'Pause beenden', again: 'Reaktivieren' },
        did: { onHold: '{name} ist pausiert', churned: '{name} ist als abgewandert markiert', active: '{name} ist wieder aktiv' },
        ask: {
          onHold: '{name} pausieren?', onHoldText: 'Es geht nichts mehr an sie raus, bis jemand die Pause beendet.', onHoldNot: '{name} wurde nicht pausiert',
          churned: '{name} als abgewandert markieren?', churnedText: 'Sie bleiben mit allen Bestellungen in der Liste, und niemand wird mehr an sie erinnert.', offHold: 'Pausiert sind sie dann nicht mehr: Was sie bezahlt haben, kann versandt werden.', churnedNot: '{name} wurde nicht als abgewandert markiert',
          why: 'Warum', whyHint: 'Das liest jeder, der den Kunden öffnet.',
        },
        figures: {
          waiting: 'Offen, netto', noneWaiting: 'Nichts ist fällig', waitingOrders: 'Eine Bestellung, in der Frist | {n} Bestellungen, in der Frist', late: 'Eine Bestellung, {days} überfällig | {n} Bestellungen, die älteste {days} überfällig',
          revenue: 'Umsatz bisher, netto', recent: '{amount} in den letzten 90 Tagen', none: 'Noch keine Bestellung wurde bezahlt',
          course: 'Umsatz pro Monat von {from} bis {to}: in {n} von {of} Monaten wurde etwas bestellt, das inzwischen bezahlt ist, am meisten im {best} mit {amount}', running: '{month} bisher',
        },
        orders: {
          title: 'Bestellungen', all: 'Alle {n} Bestellungen', left: '{n} davon Entwurf oder storniert, nicht in der Summe', every: 'Alle Bestellungen', uncounted: 'Was alle Bestellungen zusammen ergeben, konnte nicht gelesen werden.', before: '{n} frühere Bestellung | {n} frühere Bestellungen', empty: 'Noch keine Bestellungen', number: 'Bestellung', placed: 'Bestellt am', state: 'Status', total: 'Netto', late: 'Überfällig',
          status: { draft: 'Entwurf', open: 'Unbezahlt', paid: 'Zu versenden', shipped: 'Versandt', cancelled: 'Storniert' },
        },
        order: {
          new: 'Neue Bestellung', title: 'Neue Bestellung für {name}', text: 'Wie {number} vom {date}. Ändere, was diesmal anders ist.', first: 'Was brauchen sie?', whose: 'Von wem ist sie? Was sie zuletzt hatten, steht dann schon da.', find: 'Kunden suchen', lastFailed: 'Die letzte Bestellung konnte nicht gelesen werden.', newerFailed: 'Ob es eine neuere Bestellung gibt, konnte nicht gelesen werden.',
          kept: 'Eine Menge stammt vom Kunden, den du vorher gewählt hattest. | {n} Mengen stammen vom Kunden, den du vorher gewählt hattest.', takeOut: 'Entfernen', lost: 'Die neue Bestellung wurde nicht angelegt.',
          total: 'Netto | Ein Artikel, {pieces} Stück, netto | {n} Artikel, {pieces} Stück, netto', create: 'Entwurf anlegen', created: 'Entwurf {number} ist angelegt', open: 'Öffnen', nothing: 'Gib von mindestens einem Artikel an, wie viele.',
        },
        details: {
          title: 'Stammdaten', edit: 'Bearbeiten', name: 'Firma', picture: 'Bild vom Laden', pictureAdd: 'Bild wählen', pictureChange: 'Anderes Bild', pictureWrong: 'Es muss ein JPG oder PNG mit höchstens 5 MB sein.', contact: 'Kontakt', phone: 'Telefon', noPhone: 'Noch keine Nummer', email: 'E-Mail', address: 'Adresse', street: 'Straße', postalCode: 'Postleitzahl', city: 'Ort', country: 'Land',
          owner: 'Betreuer', tags: 'Tags', note: 'Notiz', noteHint: 'Was jeder wissen muss, bevor er anruft.', reason: 'Grund', reasonHint: 'Warum pausiert oder abgewandert. Er steht oben auf der Seite.', saved: 'Gespeichert',
        },
        history: {
          title: 'Verlauf', write: 'Was kam bei Anruf, Besuch oder Mail heraus?', label: 'Notiz', add: 'Notiz hinzufügen', done: 'Notiz hinzugefügt', failed: 'Deine Notiz wurde nicht hinzugefügt. Sie steht noch dort, wo du sie geschrieben hast.', back: 'Dorthin',
          added: 'hat den Kunden angelegt', changed: 'hat die Stammdaten geändert', noted: 'schrieb',
          toOnHold: 'hat den Kunden pausiert', toChurned: 'hat den Kunden als abgewandert markiert', toActive: 'hat den Kunden wieder aktiviert',
        },
      },
    },
  },
}
