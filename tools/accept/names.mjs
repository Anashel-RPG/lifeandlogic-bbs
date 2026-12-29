// follows: simple
// How the scripts name what is on the screen: with the words that the page writes in `data-go`, `data-item` and `name`. A name that the page may change is in INVENTED, and only there.
export const go = (command) => `[data-go="${command}"]`;
export const item = (id) => `[data-item="${id}"]`;
export const field = (name) => `[name="${name}"]`;
export const window_ = (key) => `#w-${key}`;
/** The one main button of a window: the model draws it with this class. */
export const MAIN = '.default';
/** The things that the board puts on each home screen, and the window that each one opens. News is a conference: its window is found by its title. */
export const DESK = { mail: 'mail', board: 'board', news: null, help: 'help', directory: 'directory', files: 'files', chat: 'chat', offline: 'offline', calendar: 'calendar',
  search: 'search', session: 'session' };
export const LOOKS = ['stripes', 'office', 'early'];

/** Names that the page may change. Each one is used by the scripts under this word, so a change is made here. */
export const INVENTED = {
  guest: 'guest', // command of the splash: enter with no account
  cancel: 'cancel', // command of a window that waits for the network, and of a card
  unlisted: 'unlisted', // the other side of « listed »
  shortcut: 'shortcut', // command: put a shortcut to the selected conference on the Desktop
  unshortcut: 'remove', // command: take the selected shortcut away
  addDate: 'new-date', // command of the calendar
  day: 'day', week: 'week', month: 'month', // commands of the calendar: the three scales
  look: 'look', // field of the settings window: stripes, office or early
  menu: '#menubar .more', // on a phone: the button of the sheet that holds the menus
  back: '#menubar .back', // on a phone: the screen before
  notListed: 'listed', chatField: 'chat', // fields of the settings, as in the shape Settings
  moreSettings: 'more-settings', // command of the settings: its second page, with the choices about the person
  signUps: 'signUps', // field of the console, as in the shape BoardSettings
  role: 'role', // field beside a person in the window of the rights
  verdict: 'verdict', // field of a case, as in the shape Decision
  fileField: 'file', // the file input of a window that takes a file
  sure: 'sure', // field of the last question of a deletion, as in the shape Leave
  scope: 'where', // field of the search window, as in the shape Ask
  chooser: '[data-choose]', // the list that asks which of two people is meant; each row is person:<number>
  inTo: '.names:has([name="to"]) .name', // one of those who stand in « To » of a new message: person:<number> or conf:<number>
  thread: '[data-thread]', // one step of the depth of an answer, on a row of a conference
  lineOfTalk: '.chatlog .line', // one line of a room
  guests: '[data-here]', // the list of who is in a room; each row is person:<number>
  progress: '[role=progressbar]', // an upload on its way
  offline: '[data-state~="offline"]', // what says that the network is gone
  heads: '.cols [data-go="sort"]', // the head of a column that sorts: a real button in its columnheader
  retry: 'retry', // command of a window that could not reach the board
  moveTo: 'folder', // field of the window that moves a letter
  toggle: 'toggle', // command of the Offline window: « Work Offline », then « Connect and send », as in the model
  show: 'view', // command: opens a file in its viewer
  localMedia: 'media', // field: the file of this computer that a viewer opens, in the library
  dismiss: 'close', // what Cancel is in a window of settings
  target: 'target', // field of Customize This Icon: the item whose drawing changes
  drawing: '[data-icon]', // one drawing offered there, with its key
  useIcon: 'assign-icon', firstIcon: 'default-icon', moreIcons: 'more-icons', fewerIcons: 'back-icons', // its commands, as in the model
  saveSettings: 'save-settings', saveProfile: 'save-profile', restorePlaces: 'restore-positions', // the model's names
  details: '[data-details]', // the part of the calendar that shows the chosen event
  waiting: '[data-waiting]', // the number of messages that wait, in the Offline window and in Session Status
  select: 'address', // command of the Directory: gives the chosen names to the draft
  copies: 'more', // command of a new message: shows Cc, Bcc and Priority
  another: 'another', again: 'again', // commands of the other side of the sign-in card: another address, a new letter
  language: 'language', // command of the sign-in card: the other language
};
