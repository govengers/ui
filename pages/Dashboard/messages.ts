// Every string the dashboard shows (D21), mounted by Dashboard.vue under home.dashboard.
export const messages = {
  en: {
    home: {
      dashboard: {
        title: 'Overview',
        morning: 'Good morning, {name}',
        afternoon: 'Good afternoon, {name}',
        evening: 'Good evening, {name}',
        failed: 'Some figures could not be loaded.',
        tiles: {
          customers: 'Active customers',
          openOrders: 'Open orders',
          late: 'None past its due date | One past its due date | {count} past their due date',
          jobs: 'Running jobs',
          revenue: 'Revenue, last 30 days',
          revenueNote: 'Paid and shipped',
          revenueCourse: 'Revenue per day over the last 30 days, {value} today',
        },
        orders: { title: 'Orders per day, last 30 days', series: 'Orders' },
        recent: {
          title: 'Recent orders',
          all: 'All orders',
          caption: 'The five newest orders',
          empty: 'No orders yet',
          number: 'Order',
          status: 'Status',
          total: 'Total',
          createdAt: 'Created',
        },
        status: { draft: 'Draft', open: 'Open', paid: 'Paid', shipped: 'Shipped', cancelled: 'Cancelled' },
        jobs: { title: 'Jobs', empty: 'No jobs running' },
        billing: {
          title: 'Billing',
          forbidden: 'Only the finance team can see billing.',
          plan: '{plan} plan, {seats} seats',
        },
      },
    },
  },
  de: {
    home: {
      dashboard: {
        title: 'Übersicht',
        morning: 'Guten Morgen, {name}',
        afternoon: 'Guten Tag, {name}',
        evening: 'Guten Abend, {name}',
        failed: 'Einige Zahlen konnten nicht geladen werden.',
        tiles: {
          customers: 'Aktive Kunden',
          openOrders: 'Offene Bestellungen',
          late: 'Keine überfällig | Eine überfällig | {count} überfällig',
          jobs: 'Laufende Jobs',
          revenue: 'Umsatz, letzte 30 Tage',
          revenueNote: 'Bezahlt und versandt',
          revenueCourse: 'Umsatz pro Tag in den letzten 30 Tagen, heute {value}',
        },
        orders: { title: 'Bestellungen pro Tag, letzte 30 Tage', series: 'Bestellungen' },
        recent: {
          title: 'Neueste Bestellungen',
          all: 'Alle Bestellungen',
          caption: 'Die fünf neuesten Bestellungen',
          empty: 'Noch keine Bestellungen',
          number: 'Bestellung',
          status: 'Status',
          total: 'Summe',
          createdAt: 'Angelegt',
        },
        status: { draft: 'Entwurf', open: 'Offen', paid: 'Bezahlt', shipped: 'Versandt', cancelled: 'Storniert' },
        jobs: { title: 'Jobs', empty: 'Keine laufenden Jobs' },
        billing: {
          title: 'Abrechnung',
          forbidden: 'Die Abrechnung sieht nur das Finanzteam.',
          plan: 'Tarif {plan}, {seats} Plätze',
        },
      },
    },
  },
}
