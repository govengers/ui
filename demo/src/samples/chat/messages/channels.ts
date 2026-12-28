// The words of the overview of all channels, of the form for a new one, and of what one does with a channel.
const en = {
  title: 'Channels', create: 'New channel', label: 'Channels of {workspace}', find: 'Find a channel, or a word that was said in one', join: 'Join', joinIt: 'Join {name}', failed: 'The channels could not be loaded.',
  tabs: { label: 'Which channels', all: 'All', joined: 'Joined', archived: 'Archived' },
  column: { name: 'Channel', said: 'Last message', found: 'Message', people: 'People', last: 'When', archived: 'Archived' },
  people: '{n} person | {n} people', silent: 'Nobody has written here yet', more: 'and in {n} more message | and in {n} more messages',
  named: 'Called or about “{query}”', wasSaid: '“{query}” was said in',
  none: 'No channel is called “{query}”', noneText: 'Nobody has written it in one either.', noneCreate: 'Create #{name}', noneArchived: 'Nothing is archived here', noneArchivedText: 'A channel that is no longer needed can be archived in its menu. It stays readable.',
  noneIn: 'Nothing here for “{query}”', noneInText: 'Found in {tabs}.', noneJoined: 'You are in no channel yet', noneJoinedText: 'Join one, and it stands in your list.', showAll: 'Show all channels', browse: 'All channels',
  form: {
    name: 'Name', taken: 'There is a {name} already, with {people} person. | There is a {name} already, with {people} people.', takenClosed: 'There is a {name} already.', open: 'Open #{name}', purpose: 'What belongs here', purposeHint: 'It stands beside the name, so that people know what to ask here.',
    who: 'Who can find it', everybody: 'Everybody at {workspace}', everybodyText: 'It can be read and joined without an invitation.', invited: 'Only who is invited', invitedText: 'Nobody else sees that it exists.',
    people: 'People', peopleHint: 'They find it in their list. You are in it anyway.', submit: 'Create channel',
  },
  wasCreated: '#{name} created', wasJoined: 'You joined {name}', wasLeft: 'You left {name}', wasMuted: '{name} is quiet', wasUnmuted: '{name} is no longer quiet', wasFollowed: 'News of {name} stands in Catch up', wasUnfollowed: 'News of {name} no longer stands in Catch up',
  wasArchived: '{name} archived', wasReopened: '{name} is open again', wasMoved: '{name} moved to {place}', place: '{section}, place {n} of {total}',
  mute: 'Mute', follow: 'News in Catch up', up: 'Move up', down: 'Move down', section: 'Move to', newSection: 'New heading', newSectionTitle: 'New heading for {name}', newSectionAction: 'Put it there', sectionName: 'Heading', sectionHint: 'It stands in your list only.',
  archive: 'Archive', reopen: 'Open it again', leave: 'Leave', leaveTitle: 'Leave #{name}?', leaveText: 'It is private. To come back you need an invitation.', leaveAction: 'Leave channel',
}
const de: typeof en = {
  title: 'Kanäle', create: 'Neuer Kanal', label: 'Kanäle von {workspace}', find: 'Kanal suchen oder ein Wort, das dort gefallen ist', join: 'Beitreten', joinIt: '{name} beitreten', failed: 'Die Kanäle ließen sich nicht laden.',
  tabs: { label: 'Welche Kanäle', all: 'Alle', joined: 'Beigetreten', archived: 'Archiviert' },
  column: { name: 'Kanal', said: 'Letzte Nachricht', found: 'Nachricht', people: 'Personen', last: 'Wann', archived: 'Archiviert' },
  people: '{n} Person | {n} Personen', silent: 'Hier hat noch niemand geschrieben', more: 'und in {n} weiteren Nachricht | und in {n} weiteren Nachrichten',
  named: 'Heißt so oder handelt von „{query}“', wasSaid: '„{query}“ fiel in',
  none: 'Kein Kanal heißt „{query}“', noneText: 'Und in keinem hat es jemand geschrieben.', noneCreate: '#{name} anlegen', noneArchived: 'Hier ist nichts archiviert', noneArchivedText: 'Ein Kanal, den niemand mehr braucht, lässt sich in seinem Menü archivieren. Er bleibt lesbar.',
  noneIn: 'Hier gibt es nichts zu „{query}“', noneInText: 'Gefunden in {tabs}.', noneJoined: 'Du bist noch in keinem Kanal', noneJoinedText: 'Tritt einem bei, dann steht er in deiner Liste.', showAll: 'Alle Kanäle zeigen', browse: 'Alle Kanäle',
  form: {
    name: 'Name', taken: 'Es gibt {name} schon, mit {people} Person. | Es gibt {name} schon, mit {people} Personen.', takenClosed: 'Es gibt {name} schon.', open: '#{name} öffnen', purpose: 'Was hierher gehört', purposeHint: 'Es steht neben dem Namen, damit alle wissen, was man hier fragt.',
    who: 'Wer ihn findet', everybody: 'Alle bei {workspace}', everybodyText: 'Man kann ihn ohne Einladung lesen und ihm beitreten.', invited: 'Nur wer eingeladen ist', invitedText: 'Sonst sieht niemand, dass es ihn gibt.',
    people: 'Personen', peopleHint: 'Sie finden ihn in ihrer Liste. Du bist ohnehin dabei.', submit: 'Kanal anlegen',
  },
  wasCreated: '#{name} angelegt', wasJoined: 'Du bist {name} beigetreten', wasLeft: 'Du hast {name} verlassen', wasMuted: '{name} ist stummgeschaltet', wasUnmuted: '{name} ist nicht mehr stummgeschaltet', wasFollowed: 'Neues aus {name} steht in Aufholen', wasUnfollowed: 'Neues aus {name} steht nicht mehr in Aufholen',
  wasArchived: '{name} archiviert', wasReopened: '{name} ist wieder offen', wasMoved: '{name} verschoben: {place}', place: '{section}, Platz {n} von {total}',
  mute: 'Stumm', follow: 'Neues in Aufholen', up: 'Nach oben', down: 'Nach unten', section: 'Verschieben nach', newSection: 'Neue Überschrift', newSectionTitle: 'Neue Überschrift für {name}', newSectionAction: 'Dorthin stellen', sectionName: 'Überschrift', sectionHint: 'Sie steht nur in deiner Liste.',
  archive: 'Archivieren', reopen: 'Wieder öffnen', leave: 'Verlassen', leaveTitle: '#{name} verlassen?', leaveText: 'Der Kanal ist privat. Zurück kommst du nur mit einer Einladung.', leaveAction: 'Kanal verlassen',
}
export const channels = { en, de }
