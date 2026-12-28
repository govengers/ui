// Every string the changelog page shows (D21), mounted by Changelog.vue under help; the group
// headings are the ui.group* keys WhatsNew uses too.
export const messages = {
  en: {
    help: {
      changelog: {
        title: 'What has changed',
        running: 'You are on {version}, released {date}.',
        runningOnly: 'You are on {version}.',
        current: 'Current',
        search: 'Search the changes',
        audience: 'Whom it is for',
        everybody: 'All changes',
        found: 'One change | {n} changes',
        seen: 'Everything above is new since your last visit',
        older: 'One older version | {n} older versions',
        versions: 'Versions',
        copyRelease: 'Copy link to {version}',
        copyChange: 'Copy link to this change',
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
        current: 'Aktuell',
        search: 'Änderungen durchsuchen',
        audience: 'Für wen',
        everybody: 'Alle Änderungen',
        found: 'Eine Änderung | {n} Änderungen',
        seen: 'Alles darüber ist neu seit deinem letzten Besuch',
        older: 'Eine ältere Version | {n} ältere Versionen',
        versions: 'Versionen',
        copyRelease: 'Link zu {version} kopieren',
        copyChange: 'Link zu dieser Änderung kopieren',
        empty: 'Noch keine Versionshinweise',
        emptyText: 'Ab der nächsten Version stehen sie hier.',
      },
    },
  },
} as const
