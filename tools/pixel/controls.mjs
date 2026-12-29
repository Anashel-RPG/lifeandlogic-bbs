// follows: simple, proof
// One piece of HTML for each control that version 1 adds to the model. The sampler draws them, and a screen copies their structure. All people are invented.
const glyph = (name, more = '') => `<i class="glyph" aria-hidden="true"><img src="/icons/${name}.png" alt="">${more}</i>`, flag = '<i class="signal"></i>';
const badge = (state, words) => `<span class="badge" data-state="${state}">${words}</span>`;
const head = (words, sort) => (words ? `<span role="columnheader"${sort ? ` aria-sort="${sort}"` : ''}><button class="sort" data-go="sort">${words}</button>
  </span>` : '<span role="columnheader"></span>');
const row = (icon, cells, more = '', signal = '') => `<button class="row ${more}"${more.includes('selected') ? ' aria-pressed="true"' : ''}><span>${glyph(icon,
  signal)}</span>${cells.map((c) => `<span>${c}</span>`).join('')}</button>`;
// A name with « ! » is a command that cannot act now.
const tools = (names) => `<div class="toolbar">${names.split(' ').map((n) => [n.replace('!', ''), n.endsWith('!') ? ' aria-disabled="true"' : ''])
  .map(([n, off]) => `<button class="tool" aria-label="${n}"${off}>${glyph(n)}</button>`).join('')}</div>`;
const BAR = 'compose reply! next flag! search time address-tool chat-tool files help';
const cut = (words) => `<span class="cut">${words}</span>`;

const list = `<div class="cols">${head('')}${head('Name')}${head('Size')}${head('Subject')}${head('Date', 'descending')}</div>
${row('message', ['Mara Chen', '1K', 'Tonight’s radio check', '8:12 AM'], '', flag)}
${row('message', ['Jon Bell', '12K', `${cut('Tide chart, December')} ${badge('pending', 'waiting for approval')}`, '7:48 AM'], 'selected', flag)}
${row('draft', ['To: Jo Park', '1K', `${cut('New directory')} ${badge('unsent', 'unsent')}`, 'Dec 16'])}
${row('message', ['To: Lea Klein', '2K', `${cut('Weather reports')} ${badge('waiting', 'leaves at 9:40')}`, 'Dec 16'])}
${row('message', ['Former member', '1K', 'Message removed by its author', 'Dec 14'], 'gone')}
${row('message', ['Night Desk', '3K', `${cut('Friday line maintenance, with a title that is far too long for its column')} ${badge('urgent', 'urgent')}`, 'Dec 14'])}
<div class="rest"><button>Show older messages</button></div>`;

const people = `<div class="tabs" role="tablist"><button class="tab" role="tab" aria-selected="true">People</button><button class="tab" role="tab" aria-selected="false">Conferences</button></div>
<div class="list c3"><div class="cols">${head('')}${head('Name', 'ascending')}${head('Place')}${head('State')}</div>
${row('user', ['Jo Park', 'Harbour Point', badge('online', 'online')])}${row('user', ['Jon Bell', 'Old wharf', badge('offline', 'offline')], 'selected')}${row('user', ['Lea Klein', 'North pier',
  badge('suspended', 'suspended')])}</div>`;

const leaf = (icon, words, tally, more = '', inside = '') => `<li role="treeitem" ${more} tabindex="-1"><div class="leaf"><i class="twist"></i>${glyph(icon,
  tally ? flag : '')}<span>${words}</span>${tally ? `<b class="tally">${tally} unread</b>` : ''}</div>${inside && `<ul role="group">${inside}</ul>`}</li>`;
const tree = `<ul class="tree" role="tree" aria-label="Conferences">${leaf('board', 'Harbour Watch', 3, 'aria-expanded="true" aria-selected="false"',
  leaf('board', 'Buoys and lights', 0, 'aria-expanded="true" aria-selected="true"', leaf('board', 'Missing red buoy', 1, 'aria-selected="false"')) + leaf('board-private', 'Night watch', 0,
    'aria-expanded="false" aria-selected="false"'))}
${leaf('chat', 'Public Chat', 0, 'aria-selected="false"')}${leaf('news', 'News', 1, 'aria-selected="false"')}</ul>`;
const split = `<div class="split"><div class="pane">${tree}</div><div class="splitter" role="separator" aria-orientation="vertical" aria-valuenow="220" aria-label="Width of the list" tabindex="0">
  </div>
<div class="pane"><div class="panel"><b>From</b><span><button class="byline">Mara Chen</button></span><b>Subject</b><span>Tonight’s radio check</span></div>
<div class="text"><div class="quote">Who can listen from the old wharf?</div>I can.<label class="choice"><input type="checkbox" checked>Letter shortcuts</label>
  The tide chart is at <a href="#x">harbour.example.com/tides</a>.</div>
  <div class="attachment">${glyph('image')}Wharf.jpg <button>View</button></div></div></div>`;

const fields = `<div class="form"><label>Name<input name="name" value="Jo Park" aria-invalid="true" aria-describedby="w1">
  <span class="wrong" id="w1">Somebody already has this name. Add a letter or choose another one.</span></label>
<label>To<div class="names">
  <span class="name"><span>Lea Klein</span><button aria-label="Remove Lea Klein"></button></span>
  <span class="name"><span>Harbour Watch</span><button aria-label="Remove Harbour Watch"></button></span><input name="to" value="jo"></div></label>
<label>Time zone<select name="zone"><option>Montréal</option></select><small>Dates show in this zone.</small></label>
<fieldset class="choices"><legend>Who may read</legend>
  <label class="choice"><input type="radio" name="r" checked><span>Every member</span></label>
  <label class="choice"><input type="radio" name="r"><span>People that you name<small>Nobody else sees that it exists.</small></span></label>
<label class="choice"><input type="radio" name="r" disabled><span>Visitors</span></label></fieldset>
<fieldset class="group"><legend>Directory</legend>
  <label class="choice"><input type="checkbox" checked>List me in the Directory</label><label class="choice"><input type="checkbox">Show when I am online</label></fieldset>
<div class="bar"><button>Cancel</button><button disabled>Restore</button><button class="default">Save</button></div></div>`;
const suggest = '<ul class="suggest" role="listbox"><li role="option" aria-selected="true"><span>Jo Park</span><small>Harbour Point</small></li>'
  + '<li role="option" aria-selected="false"><span>Jon Bell</span><small>Old wharf</small></li></ul>';

const writing = `<div class="form tall"><label>Subject<input name="subject" value="Re: Beacon test schedule"></label>
  <textarea name="body" aria-label="Message">I can hear it from the library.</textarea>
<div class="transfer">${glyph('image')}<b>Wharf-at-dawn.jpg</b><small>3.1 of 8.2 MB</small><progress max="100" value="38" aria-label="Wharf-at-dawn.jpg"></progress><button>Stop</button></div>
<div class="transfer">${glyph('audio')}<b>Beacon.wav</b><small>waiting for the network</small><progress aria-label="Beacon.wav"></progress><button>Stop</button></div>
<div class="bar"><b>${badge('unsent', 'unsent')}</b><button>Directory…</button><button class="default">Send</button></div></div>`;

const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], event = (n, title, more = '',
  small = '') => `<button class="bare event e${n}" aria-pressed="${more.includes('chosen')}" ${more.replace('chosen', '')}>${title}${small && `<small>${small}</small>`}</button>`;
const span = (title, on) => `<div class="span"><button aria-label="Before">‹</button><button>Today</button><button aria-label="After">›</button><h2>${title}</h2>${['Day', 'Week',
  'Month'].map((w) => `<button aria-pressed="${w === on}">${w}</button>`).join('')}</div>`;
const slots = {
  9: { 0: [`<td rowspan="2">${event(0, 'Radio net', 'chosen')}</td>`] }, 10: { 0: [], 2: [`<td>${event(2, 'Mail call')}${event(3, 'Tide chart')}</td>`] },
  11: { 4: [`<td>${event(4, 'Club meeting', 'data-state="waiting"', 'no answer yet')}</td>`] }, 12: { 1: [`<td>${event(1, 'Beacon test')}</td>`],
    5: [`<td>${event(3, 'Wharf visit', 'data-state="no"', 'declined')}</td>`] },
};
const week = `${span('13 to 19 December 1999', 'Week')}<div class="week full"><table><tr><th>Time</th>${days.map((d,
  i) => `<th${i === 3 ? ' aria-current="date"' : ''}>${d}<small>${13 + i} Dec</small></th>`).join('')}</tr>
${[9, 10, 11, 12].map((h) => `<tr><td>${h === 12 ? 'Noon' : `${h} AM`}</td>${days.map((_, i) => (slots[h][i] ? slots[h][i].join('') : '<td></td>')).join('')}</tr>`).join('')}</table></div>
<div class="event-detail"><b>Radio net</b> &nbsp; Mon 13 Dec, 9 to 11 AM, Mara Chen<p>Check the eastern aerial on channel 3.</p></div>`;
const month = `${span('December 1999', 'Month')}<table class="month"><tr>${days.map((d) => `<th>${d}</th>`).join('')}</tr>${[0, 1, 2, 3, 4].map((w) => `<tr>${days.map((_, d) => {
  const n = w * 7 + d - 1, other = n < 1 || n > 31, today = n === 16;
  return `<td${other ? ' class="other"' : ''}${today ? ' aria-current="date"' : ''}>
    <button class="date" aria-label="${n}">${other ? (n < 1 ? 30 + n : n - 31) : n}${today ? '<span class="sr"> today</span>' : ''}</button>${n === 13 ? event(0,
    '9 Radio net') : ''}${n === 15 ? `${event(2, '10 Mail call')}<button class="others">2 more</button>` : ''}</td>`;
}).join('')}</tr>`).join('')}</table>`;
const agenda = `${span('13 to 19 December', 'Week')}<ol class="agenda"><li><h3>Monday 13</h3>${event(0, 'Radio net', '', '9 to 11 AM, Mara Chen')}</li><li><h3>Wednesday 15</h3>${event(2,
  'Mail call', '', '10 AM, Lea Klein')}${event(3, 'Tide chart', '', '10 AM, Jon Bell')}</li></ol>`;

const line = (time, who, words, more = '') => `<div class="line ${more}"><time>${time}</time><button class="byline">${who}</button><p>${words}</p>
  <button class="bare" aria-label="Acts for the line of ${who}">•••</button></div>`;
const chat = `<div class="form tall"><div class="bar"><b>Three people here</b><button>Invite…</button></div><div class="chatlog" role="log">${line('8:02', 'Mara Chen',
  'Has the fog lifted yet?')}${line('8:03', 'Jon Bell', 'Clear to the west. The east pier still hides under it, and the lamp is on.')}
<div class="said">Lea Klein came in.</div>${line('8:05', 'Alex Grant', 'Meet on the pier at six.',
  'mine')}</div><div class="bar"><input class="grow" name="line" placeholder="Type a line" aria-label="Your line"><button class="default">Send</button></div></div>`;
const chosenLine = '<div class="banner"><p><b>Offline.</b> You can read what is open. What you write waits here.</p><button>Try now</button></div>';

const window = (kind, title, box, content, { bar = '', summary = '', bottom = 'Life and Logic BBS', status = '', icon = kind, active = false, before = '' } = {}) => ({ kind, title, box, content,
  bar, summary, bottom, status, icon, active, before });
/** The windows of the sampler. `box`: left, top, width, height on a stage of 1440 × 1000. `wide`: only there. `small`: only on a phone. */
export const WINDOWS = [
  window('mail', 'MailBox', [10, 40, 700, 335], chosenLine + list, { bar: tools(BAR), summary: 'MailBox &nbsp; <b>2 unread</b><span data-member>Alex Grant</span>',
    status: 'Two messages wait for the network.' }),
  window('board', 'Conferences', [720, 40, 700, 260], split, { summary: 'Conferences <span class="badge" data-member data-state="pending">2 waiting for approval</span>'
    + '<span><button class="bare">Alex Grant</button></span>' }),
  window('directory', 'Directory', [720, 310, 440, 200], people, { icon: 'address' }),
  window('settings', 'New Conference', [10, 385, 480, 480], fields),
  window('compose', 'New Message', [500, 520, 470, 380], writing),
  window('chat', 'Public Chat', [980, 520, 440, 340], chat),
  window('mail', 'Trash', [1170, 310, 250, 200], `<div class="empty">${glyph('delete')}<p>Nothing here. A deleted message stays 30 days.</p><button>Open MailBox</button></div>`,
    { icon: 'delete' }),
  window('conf', 'Harbour Watch', [10, 875, 300, 135], '<div class="busy" role="status"><i><b></b></i><span>Opening the conference…</span></div>', { icon: 'board' }),
  window('files', 'File Library', [980, 870, 440, 130], '<div class="fault" role="alert"><p>The library did not answer. Your files are safe.</p><button class="default">Try again</button></div>',
    { active: true }),
];
export const DATES = [
  window('calendar', 'Calendar', [10, 40, 800, 440], week), window('calendar', 'Month', [820, 40, 610, 560], month, { icon: 'month' }), window('calendar', 'Agenda', [10, 490, 380, 400], agenda,
    { icon: 'week' }),
  window('splash', 'Life and Logic BBS', [400, 490, 612, 500], `<button class="flat"><span class="splash"><span class="sky">
    <img class="coast" src="/splash/harbour.webp" alt="A lighthouse at night"><span class="wordmark"><b>Life and Logic</b><small>BBS</small></span></span>
<span class="connection">${glyph('board')}<span>The board is open</span><strong>Connect…</strong></span></span></button>`, { active: true, icon: 'desktop' }),
];
export const MENU = `<h2 class="cmd-group">Message</h2><button class="cmd" role="menuitem"><span>Reply</span><span class="shortcut">R</span></button><button class="cmd over" role="menuitem">
  <span>Mark Unread</span><span class="shortcut">U</span></button>
<button class="cmd" role="menuitem" aria-disabled="true"><span>Unsend</span></button>
<button class="cmd separated" role="menuitemcheckbox" aria-checked="true"><span>Quote when I reply</span></button>`;
export const QUESTION = window('question', 'Close this message?', [560, 300, 380, 170],
  '<div class="form"><p>Your message is not sent. What do you want to do with it?</p>'
  + '<div class="bar"><button>Discard</button><button>Keep</button><button class="default">Send</button></div></div>', { icon: 'question', active: true });
export { suggest, glyph };
