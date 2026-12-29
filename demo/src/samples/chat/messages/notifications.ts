// The words of the notifications: the settings, what they would have done, and a notice on the screen.
const en = {
  title: 'Notifications', open: 'Notifications', failed: 'Your settings could not be loaded.', sample: 'Sample: nothing leaves this page.',
  paused: 'Paused until {time}. Until then nothing tells you anything; what is for you waits in Catch up.', resume: 'Resume', pause: 'Pause',
  // The settings read out loud.
  aloud: {
    all: 'You are told about every message', addressed: 'You are told about mentions, decisions and direct messages', none: 'You are told nothing',
    when: '{days} from {from} to {to}', everyDay: 'every day', run: '{first} to {last}',
    words: '{words} counts like a mention | {words} count like a mention', wordsThere: 'There {words} counts like a mention | There {words} count like a mention', butPeople: 'what {names} sends you | what {names} send you', butChannels: 'what {names} tells you | what {names} tell you', through: 'What {names} sends you comes at once, at any hour | What {names} send you comes at once, at any hour',
    channelsAll: '{names} tells you every message | {names} tell you every message', channelsAddressed: '{names} tells you what is meant for you | {names} tell you what is meant for you', channelsNone: '{names} tells you nothing | {names} tell you nothing',
  },
  about: 'Tell me about', aboutIn: 'In {places}.', aboutHere: 'The numbers are those of {here}.', aboutLevel: { all: 'Every message', addressed: 'Mentions, decisions and direct messages', none: 'Nothing' }, of: '{n} of {all}',
  hours: 'Hours', days: 'Days', hoursHint: 'What comes outside them is held until they begin.', from: 'From', to: 'to', oneDay: 'At least one day is needed. To hear nothing, choose Nothing above.',
  through: 'Always let through', throughHint: 'Their direct messages, mentions and questions to you come at once: at any hour, and when you chose Nothing. The rest of what they write follows your rules. Only a pause stops it.', throughEmpty: 'Add a person',
  words: 'Words', wordsHint: 'A message that has one tells you, too. Only the whole word counts: “pane” is not found in “panel”.', wordsIdle: 'You chose Nothing above: words do not tell you either.', wordsAll: 'You chose Every message above: each one tells you already.', wordsEmpty: 'Add a word',
  own: 'Channels with their own rule', ownNone: 'All of them follow the choice above.', addChannel: 'Add a channel', levelOf: 'What {name} tells you', choose: 'Choose what it tells you', remove: 'Take away the rule of {name}',
  toast: {
    about: { all: 'You are told about every message', addressed: 'You are told about what is meant for you', none: 'You are told nothing', but: 'You are told nothing, except {what}' },
    hours: 'Your hours are {from} to {to}', days: 'Your days are {days}', let: '{name} is always let through | {name} are always let through', letNot: '{name} is held outside your hours, like everybody | {name} are held outside your hours, like everybody',
    word: '{name} tells you now | {name} tell you now', wordIdle: '{name} is kept. While Nothing is chosen it does not tell you | {name} are kept. While Nothing is chosen they do not tell you', wordNot: '{name} does not tell you any more | {name} do not tell you any more', level: '{name}: {level}', levelNot: '{name} follows the general rule', paused: 'Paused until {time}', resumed: 'Notifications are on again',
  },
  // What they would have done.
  since: 'Since {when}', would: 'of {all} message would have told you | of {all} messages would have told you', wouldShort: '{n} of {all} would have told you',
  now: 'At once', held: 'Held until {time}', quiet: 'Would not have told you', list: 'What would have told you, and what not',
  none: 'None of {n} message | None of {n} messages', noneText: 'You would find {n} conversation in Catch up. | You would find {n} conversations in Catch up.', nothing: 'Nothing was written', nothingText: 'As soon as there are messages, you see here what your choices do with them.',
  messages: '{n} message | {n} messages',
  why: { every: 'every message', addressed: 'mentions you', asks: 'asks you', direct: 'direct', word: '“{word}”', person: 'always' },
  let: 'Always let through', letIt: 'Always let through: {name}', tell: 'Every message', tellIt: 'Every message in {name}',
  notice: { said: '{name} in {place}', answered: '{name} answered in {place}', refused: 'Not sent to {place}', held: '{n} message came outside your hours | {n} messages came outside your hours', show: 'Open' },
}
const de: typeof en = {
  title: 'Benachrichtigungen', open: 'Benachrichtigungen', failed: 'Deine Einstellungen ließen sich nicht laden.', sample: 'Beispiel: Nichts verlässt diese Seite.',
  paused: 'Pause bis {time}. Bis dahin meldet sich nichts; was für dich ist, wartet im Aufholen.', resume: 'Pause beenden', pause: 'Pause',
  aloud: {
    all: 'Dir wird jede Nachricht gemeldet', addressed: 'Dir werden Erwähnungen, Entscheidungen und Direktnachrichten gemeldet', none: 'Dir wird nichts gemeldet',
    when: '{days} von {from} bis {to}', everyDay: 'jeden Tag', run: '{first} bis {last}',
    words: '{words} zählt wie eine Erwähnung | {words} zählen wie eine Erwähnung', wordsThere: 'Dort zählt {words} wie eine Erwähnung | Dort zählen {words} wie eine Erwähnung', butPeople: 'was {names} dir schickt | was {names} dir schicken', butChannels: 'was {names} dir meldet | was {names} dir melden', through: 'Was {names} dir schickt, kommt sofort, zu jeder Stunde | Was {names} dir schicken, kommt sofort, zu jeder Stunde',
    channelsAll: '{names} meldet dir jede Nachricht | {names} melden dir jede Nachricht', channelsAddressed: '{names} meldet dir, was für dich bestimmt ist | {names} melden dir, was für dich bestimmt ist', channelsNone: '{names} meldet dir nichts | {names} melden dir nichts',
  },
  about: 'Melde mir', aboutIn: 'In {places}.', aboutHere: 'Die Zahlen sind die von {here}.', aboutLevel: { all: 'Jede Nachricht', addressed: 'Erwähnungen, Entscheidungen und Direktnachrichten', none: 'Nichts' }, of: '{n} von {all}',
  hours: 'Zeiten', days: 'Tage', hoursHint: 'Was außerhalb kommt, wartet, bis sie beginnen.', from: 'Von', to: 'bis', oneDay: 'Mindestens ein Tag muss bleiben. Um nichts zu hören, wähle oben Nichts.',
  through: 'Immer durchlassen', throughHint: 'Ihre Direktnachrichten, Erwähnungen und Fragen an dich kommen sofort: zu jeder Stunde, und auch wenn du Nichts gewählt hast. Für alles andere von ihnen gelten deine Regeln. Nur eine Pause hält sie auf.', throughEmpty: 'Person hinzufügen',
  words: 'Wörter', wordsHint: 'Auch eine Nachricht mit einem davon wird gemeldet. Es zählt nur das ganze Wort: „Glas“ steckt nicht in „Glaser“.', wordsIdle: 'Oben ist Nichts gewählt: Auch Wörter melden dann nichts.', wordsAll: 'Oben ist Jede Nachricht gewählt: Es wird ohnehin alles gemeldet.', wordsEmpty: 'Wort hinzufügen',
  own: 'Kanäle mit eigener Regel', ownNone: 'Alle folgen der Wahl oben.', addChannel: 'Kanal hinzufügen', levelOf: 'Was {name} dir meldet', choose: 'Wähle, was er dir meldet', remove: 'Regel von {name} entfernen',
  toast: {
    about: { all: 'Dir wird jede Nachricht gemeldet', addressed: 'Dir wird gemeldet, was für dich bestimmt ist', none: 'Dir wird nichts gemeldet', but: 'Dir wird nichts gemeldet, außer {what}' },
    hours: 'Deine Zeiten sind {from} bis {to}', days: 'Deine Tage sind {days}', let: '{name} kommt immer durch | {name} kommen immer durch', letNot: '{name} wartet außerhalb deiner Zeiten wie alle | {name} warten außerhalb deiner Zeiten wie alle',
    word: '{name} meldet sich jetzt | {name} melden sich jetzt', wordIdle: '{name} ist gemerkt. Solange Nichts gewählt ist, meldet es sich nicht | {name} sind gemerkt. Solange Nichts gewählt ist, melden sie sich nicht', wordNot: '{name} meldet sich nicht mehr | {name} melden sich nicht mehr', level: '{name}: {level}', levelNot: '{name} folgt der allgemeinen Regel', paused: 'Pause bis {time}', resumed: 'Benachrichtigungen sind wieder an',
  },
  since: 'Seit {when}', would: 'von {all} Nachricht wäre gemeldet worden | von {all} Nachrichten wären gemeldet worden', wouldShort: '{n} von {all} wären gemeldet worden',
  now: 'Sofort', held: 'Zurückgehalten bis {time}', quiet: 'Wäre nicht gemeldet worden', list: 'Was gemeldet worden wäre und was nicht',
  none: 'Keine von {n} Nachricht | Keine von {n} Nachrichten', noneText: 'Im Aufholen fändest du {n} Unterhaltung. | Im Aufholen fändest du {n} Unterhaltungen.', nothing: 'Es wurde nichts geschrieben', nothingText: 'Sobald es Nachrichten gibt, siehst du hier, was deine Wahl mit ihnen macht.',
  messages: '{n} Nachricht | {n} Nachrichten',
  why: { every: 'jede Nachricht', addressed: 'erwähnt dich', asks: 'fragt dich', direct: 'direkt', word: '„{word}“', person: 'immer' },
  let: 'Immer durchlassen', letIt: 'Immer durchlassen: {name}', tell: 'Jede Nachricht', tellIt: 'Jede Nachricht in {name}',
  notice: { said: '{name} in {place}', answered: '{name} hat in {place} geantwortet', refused: 'Nicht gesendet an {place}', held: '{n} Nachricht kam außerhalb deiner Zeiten | {n} Nachrichten kamen außerhalb deiner Zeiten', show: 'Öffnen' },
}
export const notifications = { en, de }
