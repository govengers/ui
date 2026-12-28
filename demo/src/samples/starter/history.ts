// The versions before the visit, in both languages, as a project keeps them: one file per line. The two
// newest, which the bar and the corner talk about, are in release.ts.
export const history: Record<'en' | 'de', Record<string, string>> = {
  en: {
    '/changelog/2.3.md': `# 2.3 - Orders from start to end

Every order shows where it stands, and what has to happen next.

## 2.3.1 - 2026-11-03

### Fixes
- The date an order was shipped follows the time zone of the company, not that of the computer.
- **Shipping:** Two people can mark orders as shipped at the same time.

## 2.3.0 - 2026-10-20

### Features
- An order has a page of its own with its articles, taxes and address. [Open the orders](/orders)
- Mark many orders as paid at once.
- **Shipping:** Orders that are paid stand together under "To ship". [Look at them](/orders?tab=paid)

### Changes
- Cancelling asks for the reason, and the customer reads it.
`,
    '/changelog/2.2.md': `# 2.2 - Your way of working

## 2.2.1 - 2026-10-06

### Security
- **Administrators:** An API key that has expired stops within a minute. Before it could work for up to an hour. [Look at the keys](/settings?tab=keys)

### Fixes
- Compact tables keep their columns when the window becomes narrow.

## 2.2.0 - 2026-09-22

### Features
- Theme, density and language are yours, on every device its own. [Choose yours](/settings?tab=appearance)
- Each of the four emails can be switched off. [Choose them](/settings?tab=mails)
- **Administrators:** See the order confirmation while you change what it says. [Open the company](/settings)
`,
    '/changelog/2.1.md': `# 2.1 - Customers in groups

## 2.1.0 - 2026-08-25

### Features
- Customers carry tags, and the list filters by them. [Open the customers](/customers)
- **Accounting:** Every customer shows what they owe and since when.

### Fixes
- The search finds "Müller" when somebody types "muller".
`,
    '/changelog/2.0.md': `# 2.0 - One place for everything

Customers and orders in one application instead of two tables and a folder.

## 2.0.0 - 2026-08-04

### Features
- The overview shows the month against the one before. [Open it](/)
- What one person changes is on everybody's screen at once.

### Changes
- **Accounting:** Amounts are net everywhere; the tax stands on the order.
`,
  },
  de: {
    '/changelog/2.3.md': `# 2.3 - Bestellungen von Anfang bis Ende

Jede Bestellung zeigt, wo sie steht und was als Nächstes zu tun ist.

## 2.3.1 - 2026-11-03

### Fixes
- Das Versanddatum richtet sich nach der Zeitzone der Firma, nicht nach der des Computers.
- **Versand:** Zwei Leute können gleichzeitig Bestellungen als versandt markieren.

## 2.3.0 - 2026-10-20

### Features
- Eine Bestellung hat eine eigene Seite mit Artikeln, Steuern und Adresse. [Bestellungen öffnen](/orders)
- Viele Bestellungen lassen sich auf einmal als bezahlt markieren.
- **Versand:** Bezahlte Bestellungen stehen zusammen unter „Zu versenden“. [Ansehen](/orders?tab=paid)

### Changes
- Wer storniert, nennt den Grund, und der Kunde liest ihn.
`,
    '/changelog/2.2.md': `# 2.2 - So arbeitest du

## 2.2.1 - 2026-10-06

### Security
- **Administration:** Ein abgelaufener API-Schlüssel gilt nach spätestens einer Minute nicht mehr. Vorher konnte es eine Stunde dauern. [Schlüssel ansehen](/settings?tab=keys)

### Fixes
- Kompakte Tabellen behalten ihre Spalten, wenn das Fenster schmal wird.

## 2.2.0 - 2026-09-22

### Features
- Farbschema, Dichte und Sprache wählst du selbst, auf jedem Gerät für sich. [Auswählen](/settings?tab=appearance)
- Jede der vier E-Mails lässt sich abschalten. [Auswählen, welche](/settings?tab=mails)
- **Administration:** Die Bestellbestätigung ist zu sehen, während du änderst, was darin steht. [Firma öffnen](/settings)
`,
    '/changelog/2.1.md': `# 2.1 - Kunden in Gruppen

## 2.1.0 - 2026-08-25

### Features
- Kunden tragen Schlagwörter, und die Liste filtert danach. [Kunden öffnen](/customers)
- **Buchhaltung:** Bei jedem Kunden steht, was offen ist und seit wann.

### Fixes
- Die Suche findet „Müller“ auch, wenn jemand „muller“ tippt.
`,
    '/changelog/2.0.md': `# 2.0 - Alles an einem Ort

Kunden und Bestellungen in einer Anwendung statt in zwei Tabellen und einem Ordner.

## 2.0.0 - 2026-08-04

### Features
- Die Übersicht stellt den Monat neben den davor. [Öffnen](/)
- Was eine Person ändert, steht sofort auf allen Bildschirmen.

### Changes
- **Buchhaltung:** Beträge sind überall netto; die Steuer steht auf der Bestellung.
`,
  },
}
