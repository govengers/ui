// Every string the dashboard shows (D21), mounted by Dashboard.vue under home.dashboard.
export const messages = {
  en: {
    home: {
      dashboard: {
        failed: 'Some figures could not be loaded.',
        first: {
          title: 'No orders yet',
          text: 'An order begins with who places it. From then on you see here what waits for you and what was ordered.',
          action: 'Choose a customer',
        },
        sales: {
          title: 'Orders placed',
          period: 'In the last 12 weeks, net',
          before: 'in the 12 weeks before',
          orders: 'No orders | One order | {n} orders',
          perWeek: 'Orders placed per week, last 12 weeks',
          week: 'Week',
          ofWeek: 'of {days}',
        },
        waiting: {
          title: 'Waiting for you',
          open: 'orders wait for payment | order waits for payment | orders wait for payment',
          late: 'None past its due date | One past its due date, {total} net | {count} past their due date, {total} net',
          paid: 'orders are paid and can go out | order is paid and can go out | orders are paid and can go out',
          draft: 'drafts to confirm | draft to confirm | drafts to confirm',
          onHold: 'customers are on hold | customer is on hold | customers are on hold',
          none: 'Nothing waits for you',
          noneHint: 'Nothing is unpaid, unsent or unconfirmed, and no customer is on hold.',
        },
        recent: {
          title: 'Newest orders',
          all: 'All orders',
          caption: 'The six newest orders',
          number: 'Order',
          customer: 'Customer',
          createdAt: 'Placed',
          status: 'Status',
          total: 'Net total',
        },
        status: { draft: 'Draft', open: 'Unpaid', late: 'Payment late', paid: 'To ship', shipped: 'Shipped', cancelled: 'Cancelled' },
        jobs: { title: 'In the background', export: 'Export of all customers', import: 'Import of the address list', report: 'Report for the year', moreBroken: 'One more has failed | {n} more have failed' },
      },
    },
  },
  de: {
    home: {
      dashboard: {
        failed: 'Einige Zahlen konnten nicht geladen werden.',
        first: {
          title: 'Noch keine Bestellungen',
          text: 'Eine Bestellung beginnt mit dem, der sie aufgibt. Danach siehst du hier, was auf dich wartet und was bestellt wurde.',
          action: 'Kunden auswählen',
        },
        sales: {
          title: 'Bestellwert',
          period: 'In den letzten 12 Wochen, netto',
          before: 'in den 12 Wochen davor',
          orders: 'Keine Bestellungen | Eine Bestellung | {n} Bestellungen',
          perWeek: 'Bestellwert pro Woche, letzte 12 Wochen',
          week: 'Woche',
          ofWeek: 'vom {days}',
        },
        waiting: {
          title: 'Wartet auf dich',
          open: 'Bestellungen warten auf Zahlung | Bestellung wartet auf Zahlung | Bestellungen warten auf Zahlung',
          late: 'Keine überfällig | Eine überfällig, {total} netto | {count} überfällig, {total} netto',
          paid: 'Bestellungen sind bezahlt und können versandt werden | Bestellung ist bezahlt und kann versandt werden | Bestellungen sind bezahlt und können versandt werden',
          draft: 'Entwürfe zu bestätigen | Entwurf zu bestätigen | Entwürfe zu bestätigen',
          onHold: 'Kunden sind gesperrt | Kunde ist gesperrt | Kunden sind gesperrt',
          none: 'Nichts wartet auf dich',
          noneHint: 'Nichts ist unbezahlt, unversandt oder unbestätigt, und kein Kunde ist gesperrt.',
        },
        recent: {
          title: 'Neueste Bestellungen',
          all: 'Alle Bestellungen',
          caption: 'Die sechs neuesten Bestellungen',
          number: 'Bestellung',
          customer: 'Kunde',
          createdAt: 'Eingang',
          status: 'Status',
          total: 'Netto',
        },
        status: { draft: 'Entwurf', open: 'Unbezahlt', late: 'Zahlung überfällig', paid: 'Zu versenden', shipped: 'Versandt', cancelled: 'Storniert' },
        jobs: { title: 'Im Hintergrund', export: 'Export aller Kunden', import: 'Import der Adressliste', report: 'Bericht für das Jahr', moreBroken: 'Ein weiterer ist fehlgeschlagen | {n} weitere sind fehlgeschlagen' },
      },
    },
  },
}
