// follows: simple, setting
// Opening day, in English: Help, the first News item, the bulletin boards and the words of each empty list. All of it belongs to the board, and no member, post or count is invented.
import type { Role } from '../shapes/base';
import type { NewConference } from '../shapes/conf';
import { link, text, type ReadPaper } from './say';

export const HELP: ReadPaper = {
  title: 'Help',
  parts: [
    { id: 'what', title: 'What the board is', blocks: [
      text('{board} is a place to read, write and talk with other people, made like the message boards of the 1990s.',
        'The home screen has the icons of the board, and each icon opens a window.',
        'You can move a window by its title bar, resize it from its corner, and find your windows where you left them the next time you come.'),
    ] },
    { id: 'read', title: 'How to read', blocks: [
      text('Open Bulletin Boards and choose a subject.',
        'For a conversation in your language, open Language Rooms and choose a flag. For help with the board, choose Support on the home screen.',
        'Each discussion shows its first message and its three newest replies, and View Entire History brings the older ones.',
        'In a wide window, the message you choose opens beside the list, above the messages it answers.',
        'Type a name or a subject in Filter to see the messages of one person or of one discussion.',
        'Announcements, at the bottom of a conference, come from the operator of the board, and those of a BBS from whoever runs it. Choose one to read it.',
        'A flag marks what you have not read yet.',
        'Choose Next Unread to go from one new message to the next, and Mark Unread to keep a message for later.',
        'History shows when a message was sent and what happened to it since.'),
    ] },
    { id: 'post', title: 'How to post', blocks: [
      text('Open a conference and choose New Message to begin a discussion, or choose a message and then Reply to answer it.',
        'You can answer the person alone, the conference, or everybody.',
        'What you write is saved as a draft while you type, and you can finish it later on another computer.',
        'A message to a person goes to their MailBox and stays out of the conferences.'),
    ] },
    { id: 'chat', title: 'How to chat', blocks: [
      text('Open Public Chat to talk with whoever is there.',
        'You can also invite one person to a private chat, and they are free to accept or decline.',
        'That person must show when they are online and let members invite them.',
        'Both choices are in Settings.'),
    ] },
    { id: 'find', title: 'How to find something', blocks: [
      text('Choose Find to search the messages and conferences that you can open.',
        'Find does not look for email addresses, and a message that contains one is found by its other words.',
        'The Directory lists the members who chose to be in it, and the BBSes of the members.',
        'The File Library has the files that members have shared.'),
    ] },
    { id: 'keep', title: 'How to keep something', blocks: [
      text('Drag a conference to the Desktop, or choose its command, to make a shortcut.',
        'Its icon stands on the background, behind the windows, and stays in the square where you drop it.',
        'The board remembers your places for each size of screen, and Put Icons Back lines them up again.',
        'Your MailBox can have folders, and a folder can have others inside it.',
        'What you delete goes to the trash, where you can put it back for 30 days.',
        'You can download a copy of your whole account from Settings.'),
    ] },
    { id: 'own', title: 'How to have your own BBS', blocks: [
      text('Choose Create My BBS in the File menu, or press the right button on the background.',
        'You give it a name, a welcome, an icon and its colours, and each member can have one.',
        'You choose who gets in: every member, the members who ask, or the people you invite.',
        'Customize My BBS makes its folders, answers the requests and changes its look.',
        'A picture that you choose there fills its welcome, with your greeting and Enter in the middle.',
        'New Announcement, in the Conference menu, writes to everybody in it, and the newest one stands in the welcome.',
        'Community shows the BBS of every member, and the icon of each one you join stands on your background.',
        'When you remove that icon, the board asks whether you also want to leave.'),
    ] },
    { id: 'safe', title: 'What to do about a problem', blocks: [
      text('Every message, chat line, file and profile has the command Report.',
        'You receive a number, and then the operator’s answer in Reports.',
        'You can also block a person, and their messages and invitations no longer reach you.',
        'The person is not told.'),
    ] },
    { id: 'leave', title: 'How to leave', blocks: [
      text('Choose Sign Out to end your visit on this computer.',
        'Session Status shows where else you are signed in and can end those sessions.',
        'You can delete your account from Settings, and the board offers you a copy of it first.'),
      link('Terms and rules', '/terms'), link('Privacy', '/privacy'), link('Write to us', '{contact}'),
    ] },
  ],
};

/** The first announcement of the home screen. The board signs it. */
export const FIRST_NEWS = {
  subject: 'The board is open',
  body: [
    '{board} opens today. Anybody who is 16 or older can join with an email address.',
    'Open Bulletin Boards to introduce yourself in Introduce Yourself. In Language Rooms, choose a flag to find a conversation in your language.',
    'There is no advertising, and there is no feed that chooses for you. Messages appear in the order they were written, and you decide which conferences to follow.',
    'The board is new, so some things will break. Choose Support on the home screen to tell us what happened.',
    '{operator}',
  ].join('\n\n'),
} as const;

/** `icon` is a role, and the art gives it a picture. `everyone` is the role of each member, and `visitors` the role of a person with no account. */
export interface FirstConference extends Required<Pick<NewConference, 'name' | 'about' | 'icon'>> {
  readonly key: string; readonly parent?: string; readonly everyone: Role; readonly visitors: Role;
}
const talk = { everyone: 'contributor', visitors: 'reader' } as const;
const language = { ...talk, parent: 'c-languages' } as const;
// Keep the original keys. A member's shortcut, an old address and every reply still belong to the same discussion.
export const CONFERENCES: readonly FirstConference[] = [
  { ...talk, key: 'arrivals', name: 'Introduce Yourself', icon: 'topic-users',
    about: 'Say hello to everybody. What brought you here, and what would you like to find on the board?' },
  { ...talk, key: 'old-boards', name: 'General', icon: 'notice',
    about: 'Pull up a chair. Talk about your day, the boards you used to call or anything else on your mind.' },
  { ...talk, key: 'world', name: 'World News', icon: 'topic-world',
    about: 'What’s happening where you live? Share a story and a link to the source so others can read it too.' },
  { ...talk, key: 'games-and-stories', name: 'Games', icon: 'topic-games',
    about: 'Ask for a hint, find someone to play with or tell us about a favourite game. Give a warning before you reveal an ending.' },
  { ...talk, key: 'made-by-members', name: 'Arts & Crafts', icon: 'topic-arts',
    about: 'Show us what you’re making, from a first sketch to a finished piece. Tell us how you made it or where you got stuck.' },
  { ...talk, key: 'tech', name: 'Computers & Tech', icon: 'topic-tech',
    about: 'Talk about hardware, software and running a BBS. Ask for a hand with a repair or show us your setup.' },
  { ...talk, key: 'media', name: 'Music, Movies & Books', icon: 'topic-media',
    about: 'Tell us what you’re listening to, watching or reading. What would you recommend to someone here?' },
  { key: 'languages', name: 'Language Rooms', icon: 'topic-languages', everyone: 'reader', visitors: 'reader',
    about: 'Choose a language below to join a conversation. The other bulletin boards use English.' },
  { ...language, key: 'lang-en', name: 'English', icon: 'lang-en', about: 'Chat in English with people from around the world.' },
  { ...language, key: 'lang-fr', name: 'Français (Québec)', icon: 'lang-fr', about: 'On jase en français ici. Quoi de neuf dans ton coin?' },
  { ...language, key: 'lang-ja', name: '日本語', icon: 'lang-ja', about: '日本語で気軽におしゃべりしましょう。最近、どんなことに夢中ですか？' },
  { ...language, key: 'lang-ko', name: '한국어', icon: 'lang-ko', about: '한국어로 편하게 이야기해요. 요즘 어떤 일에 푹 빠져 있나요?' },
  { ...language, key: 'lang-es', name: 'Español', icon: 'lang-es', about: 'Aquí hablamos en español. ¿Qué se cuenta por tu tierra?' },
  { ...language, key: 'lang-it', name: 'Italiano', icon: 'lang-it', about: 'Qui si chiacchiera in italiano. Che si dice dalle tue parti?' },
  { ...talk, key: 'front-desk', name: 'Support', icon: 'telephone',
    about: 'Ask for help with the board, or tell us what went wrong. Every member can post here and answer.' },
];

/** What an empty list says, and the one act that it offers. `go` is a command of the page. */
export interface Empty { readonly says: string; readonly act: string; readonly go: string }
export const EMPTY = {
  mailbox: { says: 'Your MailBox is empty. Messages from other members arrive here.', act: 'Write a message', go: 'compose' },
  folder: { says: 'This folder is empty. You can move messages here from your MailBox.', act: 'Open MailBox', go: 'mail' },
  trash: { says: 'The trash is empty. What you delete stays here for 30 days, and you can put it back.', act: 'Open MailBox', go: 'mail' },
  drafts: { says: 'You have no drafts. A message you have not finished waits here.', act: 'Write a message', go: 'compose' },
  desktop: { says: 'You have no shortcuts. A shortcut opens a conference from your Desktop.', act: 'Open Bulletin Boards', go: 'board' },
  conference: { says: 'Nobody has written here yet. The first message can be yours.', act: 'Write the first message', go: 'compose' },
  readOnlyConference: { says: 'Nobody has written here yet. You can read this conference when its first message arrives.', act: 'Open Bulletin Boards', go: 'board' },
  conferences: { says: 'There is no conference here yet.', act: 'Create a conference', go: 'new-conference' },
  news: { says: 'There is no news yet. The operator’s announcements appear here.', act: 'Open Bulletin Boards', go: 'board' },
  noUnread: { says: 'You have read everything here.', act: 'Open Bulletin Boards', go: 'board' },
  results: { says: 'Nothing matches these words in what you can open. Try fewer words, or another spelling.', act: 'Search again', go: 'search' },
  directory: { says: 'Nobody in the Directory matches. It lists only the members who chose to be in it.', act: 'Open your settings', go: 'settings' },
  online: { says: 'Nobody shows as online right now. Some members choose not to show it.', act: 'Open Public Chat', go: 'chat' },
  blocked: { says: 'You have blocked nobody.', act: 'Open the Directory', go: 'directory' },
  rooms: { says: 'There is no chat room open.', act: 'Open Bulletin Boards', go: 'board' },
  room: { says: 'Nobody has spoken yet. Type a line to begin.', act: 'Invite somebody', go: 'invite' },
  files: { says: 'The File Library is empty. A file that a member shares appears here with its description.', act: 'Share a file', go: 'attach' },
  calendar: { says: 'You have no dates in this period.', act: 'Open Calendar', go: 'calendar' },
  reports: { says: 'You have made no report. The answer to a report appears here.', act: 'Read Help', go: 'help' },
  history: { says: 'Nothing has happened to this message yet.', act: 'Close', go: 'close' },
  offline: { says: 'Nothing is waiting to be sent.', act: 'Open Session Status', go: 'session' },
  cases: { says: 'No report is waiting for you.', act: 'Open the log', go: 'log' },
  pending: { says: 'No message is waiting for approval.', act: 'Open the console', go: 'console' },
  log: { says: 'The log is empty. Each act of an operator is written here with its reason.', act: 'Open the console', go: 'console' },
  members: { says: 'No member matches these words.', act: 'Open the console', go: 'console' },
} as const satisfies Record<string, Empty>;
export type EmptyList = keyof typeof EMPTY;
