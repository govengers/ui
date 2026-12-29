// The frame, times and states.
export const frame = {
  en: {
    nav: { desk: 'Desk', fleet: 'Fleet', chat: 'Chat', agents: 'Agents', tests: 'Tests', costs: 'Costs' },
    task: {
      new: 'New task', title: 'New task', what: 'What is to be done?', whatHint: 'One task. Name what it is about: a booking, a sailing, a file.', who: 'Agent', start: 'Start the task',
    },
    search: { open: 'Search', placeholder: 'Runs, requests, agents, tests, sources', requests: 'Your turn', runs: 'Runs', agents: 'Agents', threads: 'Conversations', documents: 'Documents', sources: 'Sources', tests: 'Tests and cases' },
    live: { hold: 'Hold live updates', go: 'Go on with live updates', held: 'Live updates rest since {time}. Your agents go on working.' },
    account: { dark: 'Dark theme', light: 'Light theme', compact: 'More rows on the screen', comfortable: 'More room', shortcuts: 'Keyboard shortcuts', startOver: 'Start over', overTitle: 'Start over?', overText: 'Everything here is as it was on the first morning again: what you have decided and changed is gone, and so is what you have typed and not sent.' },
    keys: { go: 'Go to', everywhere: 'Everywhere' },
    offline: 'Your agents go on working, decisions have to wait.',
    asks: '{agent} needs you: {title}', settled: '{name} has answered: {title} | Colleagues have answered {n} requests', meanwhile: 'Meanwhile an agent has asked you: {title} | Meanwhile {n} requests have come in for you', toDesk: 'To the Desk',
    time: { yesterday: 'yesterday, {time}', tomorrow: 'tomorrow, {time}', in: 'in {time}', late: '{time} late', minutes: '{n} min', hours: '{h} h {m} min', fullHours: '{h} h', underCent: 'under 1 cent', days: '{n} day | {n} days' },
    state: {
      yours: 'Your turn', stuck: 'Stuck', working: 'Working', paused: 'Paused', waiting: 'Waiting', done: 'Done', failed: 'Failed', stopped: 'Stopped', declined: 'Declined', approved: 'Approved', answered: 'Answered',
    },
    change: { same: 'Right in both', better: 'Now right', worse: 'Newly wrong', wrong: 'Still wrong', missed: 'No answer' },
  },
  de: {
    nav: { desk: 'Eingang', fleet: 'Einsatzplan', chat: 'Chat', agents: 'Agenten', tests: 'Tests', costs: 'Kosten' },
    task: {
      new: 'Neue Aufgabe', title: 'Neue Aufgabe', what: 'Was ist zu tun?', whatHint: 'Eine Aufgabe. Nenne, worum es geht: eine Buchung, eine Fahrt, eine Datei.', who: 'Agent', start: 'Aufgabe starten',
    },
    search: { open: 'Suchen', placeholder: 'Läufe, Anfragen, Agenten, Tests, Quellen', requests: 'Du bist dran', runs: 'Läufe', agents: 'Agenten', threads: 'Gespräche', documents: 'Dokumente', sources: 'Quellen', tests: 'Tests und Fälle' },
    live: { hold: 'Aktualisierung anhalten', go: 'Aktualisierung fortsetzen', held: 'Seit {time} wird nichts aktualisiert. Deine Agenten arbeiten weiter.' },
    account: { dark: 'Dunkles Design', light: 'Helles Design', compact: 'Mehr Zeilen auf dem Bildschirm', comfortable: 'Mehr Platz', shortcuts: 'Tastenkürzel', startOver: 'Von vorn beginnen', overTitle: 'Von vorn beginnen?', overText: 'Alles hier ist wieder wie am ersten Morgen: Was du entschieden und geändert hast, ist weg, auch was du geschrieben und nicht gesendet hast.' },
    keys: { go: 'Wechseln zu', everywhere: 'Überall' },
    offline: 'Deine Agenten arbeiten weiter, Entscheidungen müssen warten.',
    asks: '{agent} braucht dich: {title}', settled: '{name} hat geantwortet: {title} | Andere haben {n} Anfragen beantwortet', meanwhile: 'Inzwischen hat dich ein Agent gefragt: {title} | Inzwischen sind {n} Anfragen für dich gekommen', toDesk: 'Zum Eingang',
    time: { yesterday: 'gestern, {time}', tomorrow: 'morgen, {time}', in: 'in {time}', late: '{time} zu spät', minutes: '{n} min', hours: '{h} h {m} min', fullHours: '{h} h', underCent: 'unter 1 Cent', days: '{n} Tag | {n} Tagen' },
    state: {
      yours: 'Du bist dran', stuck: 'Steckt fest', working: 'In Arbeit', paused: 'Pausiert', waiting: 'Wartet', done: 'Fertig', failed: 'Fehlgeschlagen', stopped: 'Angehalten', declined: 'Abgelehnt', approved: 'Genehmigt', answered: 'Beantwortet',
    },
    change: { same: 'In beiden richtig', better: 'Jetzt richtig', worse: 'Neu falsch', wrong: 'Weiterhin falsch', missed: 'Keine Antwort' },
  },
}
