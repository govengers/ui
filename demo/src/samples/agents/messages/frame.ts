// The frame, times and states.
export const frame = {
  en: {
    nav: { desk: 'Desk', fleet: 'Fleet', chat: 'Chat', agents: 'Agents', tests: 'Tests', costs: 'Costs' },
    task: {
      new: 'New task', title: 'New task', what: 'What is to be done?', whatHint: 'One task. Name what it is about: a booking, a sailing, a file.', who: 'Agent', start: 'Start the task',
    },
    search: { open: 'Search', placeholder: 'Runs, requests, agents, sources', requests: 'Your turn', runs: 'Runs', agents: 'Agents', threads: 'Conversations', documents: 'Documents', sources: 'Sources' },
    live: { hold: 'Hold live updates', go: 'Go on with live updates', held: 'Live updates rest since {time}. Your agents go on working.', goOn: 'Go on' },
    account: { dark: 'Dark theme', light: 'Light theme', compact: 'More rows on the screen', comfortable: 'More room', shortcuts: 'Keys', startOver: 'Start over' },
    keys: { go: 'Go to', goTo: 'Go to {area}', everywhere: 'Everywhere' },
    offline: 'What you see is from {time}. Your agents go on working, decisions have to wait.',
    asks: '{agent} needs you: {title}', settled: '{name} answered: {title}',
    time: { yesterday: 'yesterday, {time}', tomorrow: 'tomorrow, {time}', in: 'in {time}', late: '{time} late', minutes: '{n} min', hours: '{h} h {m} min', fullHours: '{h} h', underCent: 'under 1 cent', days: '{n} day | {n} days' },
    state: {
      yours: 'Your turn', stuck: 'Stuck', working: 'Working', waiting: 'Waiting', done: 'Done', failed: 'Failed', stopped: 'Stopped', declined: 'Declined', approved: 'Approved', answered: 'Answered',
    },
    change: { same: 'Right in both', better: 'Now right', worse: 'Newly wrong', wrong: 'Still wrong', open: 'Not back yet', missed: 'No answer' },
  },
  de: {
    nav: { desk: 'Tisch', fleet: 'Flotte', chat: 'Chat', agents: 'Agenten', tests: 'Tests', costs: 'Kosten' },
    task: {
      new: 'Neue Aufgabe', title: 'Neue Aufgabe', what: 'Was ist zu tun?', whatHint: 'Eine Aufgabe. Nenne, worum es geht: eine Buchung, eine Fahrt, eine Datei.', who: 'Agent', start: 'Aufgabe starten',
    },
    search: { open: 'Suchen', placeholder: 'Läufe, Anfragen, Agenten, Quellen', requests: 'Du bist dran', runs: 'Läufe', agents: 'Agenten', threads: 'Gespräche', documents: 'Dokumente', sources: 'Quellen' },
    live: { hold: 'Aktualisierung anhalten', go: 'Aktualisierung fortsetzen', held: 'Seit {time} wird nichts aktualisiert. Deine Agenten arbeiten weiter.', goOn: 'Fortsetzen' },
    account: { dark: 'Dunkles Design', light: 'Helles Design', compact: 'Mehr Zeilen auf dem Bildschirm', comfortable: 'Mehr Platz', shortcuts: 'Tasten', startOver: 'Von vorn beginnen' },
    keys: { go: 'Gehe zu', goTo: 'Gehe zu {area}', everywhere: 'Überall' },
    offline: 'Was du siehst, ist von {time}. Deine Agenten arbeiten weiter, Entscheidungen müssen warten.',
    asks: '{agent} braucht dich: {title}', settled: '{name} hat geantwortet: {title}',
    time: { yesterday: 'gestern, {time}', tomorrow: 'morgen, {time}', in: 'in {time}', late: '{time} zu spät', minutes: '{n} min', hours: '{h} h {m} min', fullHours: '{h} h', underCent: 'unter 1 Cent', days: '{n} Tag | {n} Tagen' },
    state: {
      yours: 'Du bist dran', stuck: 'Steckt fest', working: 'Arbeitet', waiting: 'Wartet', done: 'Fertig', failed: 'Fehlgeschlagen', stopped: 'Angehalten', declined: 'Abgelehnt', approved: 'Genehmigt', answered: 'Beantwortet',
    },
    change: { same: 'In beiden richtig', better: 'Jetzt richtig', worse: 'Neu falsch', wrong: 'Weiter falsch', open: 'Noch offen', missed: 'Keine Antwort' },
  },
}
