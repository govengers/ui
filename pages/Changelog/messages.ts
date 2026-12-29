// Every string the changelog page shows (D21), mounted by Changelog.vue under help; the group
// headings are the ui.group* keys WhatsNew uses too.
export const messages = {
  en: {
    help: {
      changelog: {
        title: 'What has changed',
        running: 'You are on {version}, released {date}.',
        runningOnly: 'You are on {version}.',
        search: 'Search the changes',
        audience: 'Whom it is for',
        everybody: 'All changes',
        found: 'No changes | One change | {n} changes',
        unknown: 'The link you followed leads to {named}, and there are no notes for that here yet.',
        never: 'The link you followed leads to {named}, and there are no notes for that.',
        seen: 'Everything above is new since your last visit',
        older: 'One older version | {n} older versions',
        versions: 'Versions',
        copyRelease: 'Copy link to {version}',
        copyChange: 'Copy link to {version}, {change}',
        empty: 'No release notes yet',
        emptyText: 'They stand here from the next version on.',
      },
    },
  },
  de: {
    help: {
      changelog: {
        title: 'Was sich geändert hat',
        running: 'Du arbeitest mit {version} vom {date}.',
        runningOnly: 'Du arbeitest mit {version}.',
        search: 'Änderungen durchsuchen',
        audience: 'Für wen',
        everybody: 'Alle Änderungen',
        found: 'Keine Änderungen | Eine Änderung | {n} Änderungen',
        unknown: 'Der Link führt zu {named}, und dazu gibt es hier noch keine Hinweise.',
        never: 'Der Link führt zu {named}, und dazu gibt es keine Hinweise.',
        seen: 'Alles darüber ist neu seit deinem letzten Besuch',
        older: 'Eine ältere Version | {n} ältere Versionen',
        versions: 'Versionen',
        copyRelease: 'Link zu {version} kopieren',
        copyChange: 'Link zu {version} kopieren, {change}',
        empty: 'Noch keine Versionshinweise',
        emptyText: 'Ab der nächsten Version stehen sie hier.',
      },
    },
  },
} as const
