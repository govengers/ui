// The words of a talk, of its bar, and of the first message to somebody.
const en = {
  huddle: 'Huddle', start: 'Huddle', go: 'Huddle, open it', title: 'Huddle with {name}', titleRoom: 'Huddle in {name}', calling: 'Calling {name}', bar: 'Huddle with {name}',
  people: 'In the huddle', speaks: 'speaks', speaking: '{name} speaks', youSpeak: 'You speak', muted: 'muted', rings: 'is called', missed: 'did not answer', alone: 'Nobody else is here yet.',
  unanswered: '{name} did not answer', unansweredText: 'Leave a message, it is there when they come back.', leaveMessage: 'Leave a message', again: 'Call again',
  shown: '{name} shows {file}', youShow: 'You show {file}', show: 'Show a file', showOther: 'Show another file', stop: 'Stop showing', find: 'Find a file', noFile: 'No file is called that.', look: 'Show {file} large',
  notes: 'Notes', notesHint: 'They go into the conversation when you leave.', mute: 'Mute', unmute: 'Unmute', invite: 'Invite somebody', leave: 'Leave', sample: 'Sample: no microphone in use.', lost: 'Reconnecting',
  change: 'Leave the huddle with {name}?', changeText: 'One huddle runs at a time.', changeAction: 'Leave and call {name}',
  was: 'Huddle, {n} minute | Huddle, {n} minutes', keyStart: 'Start or leave a huddle', keyMute: 'Mute or unmute',
}
const de: typeof en = {
  huddle: 'Huddle', start: 'Huddle', go: 'Huddle, öffnen', title: 'Huddle mit {name}', titleRoom: 'Huddle in {name}', calling: '{name} wird angerufen', bar: 'Huddle mit {name}',
  people: 'Im Huddle', speaks: 'spricht', speaking: '{name} spricht', youSpeak: 'Du sprichst', muted: 'stumm', rings: 'wird angerufen', missed: 'hat nicht geantwortet', alone: 'Noch ist niemand sonst da.',
  unanswered: '{name} hat nicht geantwortet', unansweredText: 'Hinterlass eine Nachricht, sie ist da, wenn jemand zurückkommt.', leaveMessage: 'Nachricht hinterlassen', again: 'Noch einmal anrufen',
  shown: '{name} zeigt {file}', youShow: 'Du zeigst {file}', show: 'Datei zeigen', showOther: 'Andere Datei zeigen', stop: 'Nicht mehr zeigen', find: 'Datei suchen', noFile: 'So heißt keine Datei.', look: '{file} groß zeigen',
  notes: 'Notizen', notesHint: 'Sie kommen in die Unterhaltung, wenn du gehst.', mute: 'Stumm', unmute: 'Ton an', invite: 'Jemanden dazuholen', leave: 'Verlassen', sample: 'Beispiel: kein Mikrofon in Gebrauch.', lost: 'Verbindung wird gesucht',
  change: 'Den Huddle mit {name} verlassen?', changeText: 'Es läuft immer nur einer.', changeAction: 'Verlassen und {name} anrufen',
  was: 'Huddle, {n} Minute | Huddle, {n} Minuten', keyStart: 'Huddle beginnen oder verlassen', keyMute: 'Stumm oder Ton an',
}
export const huddle = { en, de }
