# The 130 features of version 1

Use the number to find a released feature, its window and its check. [History](history.md) explains the original list. The [roadmap](../ROADMAP.md) lists requests still open. To change a window, start with the [area index](areas/README.md).

The [scanner](../tools/scan/features.mjs) checks counts, unique numbers, paths and supplied test titles. It does not run the tests. Some acceptance scripts use browsers and several people. [Script 52](../tools/accept/52.mjs) compares pictures. See [how to choose a check](../CONTRIBUTING.md#choose-a-check) for the local and private runs.

## Released features

| Number | What a person does | Window | Test |
|---|---|---|---|
| F002 | The board shows its own name, splash, icons and font. | Splash, every window | `tools/accept/52.mjs` |
| F004 | You see that the board is opening before the Desktop appears. | Splash | `tools/accept/52.mjs` |
| F006 | Your browser stays signed in for 90 days, and a visit in the last 30 days starts a new 90-day period. | Sign In | `test/sign/session.test.ts › is over ninety days after the last visit` |
| F009 | A link opens the board at the message or the conference that it names. | any window | `test/shell/rules.test.ts › opens at its address, and the way back after the sign-in is the same address` |
| F010 | You join with an email address and choose your nickname. | Sign In, Choose your nickname | `test/sign/sign-in.test.ts › brings somebody new in with one click, and the name opens the board` |
| F011 | You can read a conference without an account if it allows visitors to read. | Desktop, Bulletin Boards | `tools/accept/01.mjs` |
| F014 | You are signed in on two devices at once. | Session Status | `tools/accept/05.mjs` |
| F017 | You see where you are signed in, and since when. | Session Status | `tools/accept/05.mjs` |
| F018 | You sign out of this device. | File menu | `test/sign/session.test.ts › signs out here: the cookie goes, the session ends, and the other device stays` |
| F022 | You end one session, or all the others. | Session Status | `test/sign/end-sessions.test.ts › ends one session and leaves the others, then ends all the others and leaves this one` |
| F023 | You open an icon in its own window. | Desktop | `tools/accept/06.mjs` |
| F024 | You read the news and the help of the board. | News, Help | `tools/accept/06.mjs` |
| F026 | The top of a window says what it is and how much is new. | every list | `tools/accept/73.mjs` |
| F027 | A list says that it is loading until its rows arrive. | every list | `tools/accept/54.mjs` |
| F030 | A row shows what is unread with a flag and a word. | MailBox, conferences | `tools/accept/09.mjs` |
| F032 | You keep the usual commands in a palette that floats. | Early look | `tools/accept/71.mjs` |
| F033 | You sort a list by a heading, both ways. | MailBox, conferences | `test/conf-page/feed.test.ts › gives every row once in the order of a heading, both ways` |
| F034 | You see the conferences listed for you. | Directory, Bulletin Boards | `test/board/tree.test.ts › gives a member every conference of the tree, and somebody with no account only those that a visitor may read` |
| F035 | A private conference shows on your Desktop when you have a place in it. | Desktop | `test/desk/desk.test.ts › a place shows on the Desktop with the newest number, and every page hears that the right changed` |
| F036 | You read what a conference is about. | About This Board | `test/conf/rights.test.ts › is browsed with its description when it is open, and one inside another says so` |
| F037 | You write a message from inside a conference, already addressed to it. | New Message | `tools/accept/09.mjs` |
| F038 | You put a shortcut on the Desktop, with the same unread flag as the original. | Desktop | `tools/accept/07.mjs` |
| F039 | You remove a shortcut, and the original stays as it was. | Desktop | `test/desk/desk.test.ts › one for each thing, with the drawing chosen, and removing it leaves the unread state as it is` |
| F041 | You may read a conference and have no right to write in it. | Permissions | `tools/accept/27.mjs` |
| F042 | A message waits for approval, and readers see its title alone. | conference | `test/conf/posts.test.ts › shows the title of what waits and nothing else, on every way to it` |
| F043 | What you receive and what you send are in the same MailBox. | MailBox | `tools/accept/15.mjs` |
| F044 | Opening a message clears its flag, and you can set it again. | MailBox, conferences | `tools/accept/11.mjs` |
| F045 | You mark a whole conference as read. | Bulletin Boards menu | `test/desk/rules.test.ts › « all » clears what came before it and leaves a later flag alone` |
| F046 | You go from one unread message to the next. | Next Unread | `tools/accept/11.mjs` |
| F047 | You read a message under its sender, its recipients and its date. | Message | `tools/accept/15.mjs` |
| F048 | You follow one discussion forward and back. | Next in Thread, Previous in Thread | `tools/accept/10.mjs` |
| F049 | The subject counts the answers: Re, then Re(2). | Message | `test/mail/rules.test.ts › counts the answers: Re, then Re(2), then Re(3), whatever wrote the mark` |
| F050 | You search members, conferences and the BBSes of the members in one list. | Directory, names of a message | `tools/accept/74.mjs` |
| F051 | You find a member by parts of their name, in any order. | Directory | `test/people/directory.test.ts › are found by parts of the words, in any order and without accents, and the list grows shorter at each letter` |
| F052 | You type part of a name, and the board completes it. | New Message | `tools/accept/13.mjs` |
| F053 | When part of a name matches two people, the board asks which one. | New Message | `tools/accept/13.mjs` |
| F054 | You pick the recipients in the Directory. | Directory | `tools/accept/74.mjs` |
| F055 | You send a blind copy, which only you and that reader see. | New Message, History | `tools/accept/15.mjs` |
| F062 | You write your profile and choose a picture for it. | My Profile | `test/people/people.test.ts › own pictures, and refuses any other file` |
| F063 | You open a profile from a member’s linked name. | Profile | `tools/accept/22.mjs` |
| F064 | You see who is online among the people who chose to show it. | Public Chat, Directory | `test/people/directory.test.ts › say who is here only for those who chose to show it` |
| F067 | You write a message with a subject, recipients and a text. | New Message | `tools/accept/12.mjs` |
| F068 | Your draft is saved while you write. | New Message | `tools/accept/12.mjs` |
| F069 | You close a draft, and the board asks whether to send it, keep it or discard it. | New Message | `tools/accept/12.mjs` |
| F070 | A message that left has its date, and it is a draft no more. | MailBox | `tools/accept/17.mjs` |
| F071 | You see that a message is waiting, then that it has left. | MailBox, Offline | `tools/accept/39.mjs` |
| F072 | You undo and redo what you typed. | New Message | `test/mail-page/pen.test.ts › takes back what was typed together, then gives it again` |
| F077 | You write in Japanese, and find a word inside a sentence. | every text, Find | `test/search/fold.test.ts › Japanese, Chinese and Korean are found inside a sentence` |
| F088 | You mark a message urgent, normal or bulk. | New Message, MailBox | `tools/accept/19.mjs` |
| F092 | You see what became of a message, each act once with its time. | History | `tools/accept/19.mjs` |
| F093 | You see who downloaded the file of your private message. | History | `test/files/chain.test.ts › goes to who receives the letter, tells the sender once, and ends with the last of the two` |
| F094 | You take a message back from the people who have not filed it. | Unsend | `tools/accept/20.mjs` |
| F095 | The board says which copies it could not take back. | History | `tools/accept/20.mjs` |
| F099 | The board tells you that a message arrived, and leaves your place as it was. | Desktop | `tools/accept/43.mjs` |
| F101 | Reply goes to the usual place: the conference of a post, or the author of a letter. | Reply | `tools/accept/14.mjs` |
| F102 | You answer everybody. | Reply to All | `tools/accept/14.mjs` |
| F103 | You answer the sender alone, or the conference alone. | Reply to Sender, Reply to Board | `test/mail/rules.test.ts › a post: its author, its conference, or both` |
| F105 | You answer with a quote of the message. | Reply with Quote | `test/mail/rules.test.ts › quotes each line, and a quote again` |
| F106 | You forward a message with its files. | Forward | `test/mail/drafts.test.ts › a forward names the author, takes the files along, and answers nobody` |
| F108 | You make a folder in your MailBox and move messages into it. | MailBox | `tools/accept/20.mjs` |
| F109 | You delete a folder, and the board says what is in it before it does. | MailBox | `tools/accept/21.mjs` |
| F111 | You can restore a letter while it remains in the Trash for up to 30 days. | Trash | `tools/accept/21.mjs` |
| F114 | You search what you can read, or limit the search to the current conference and those inside it. | Find | `test/search/door.test.ts › « here » holds the conference and those inside it` |
| F119 | You go from one result to the next, and see where each one lives. | Search results | `tools/accept/32.mjs` |
| F122 | You open a private chat. | Public Chat, Chat Room | `test/chat/private.test.ts › is not found by a stranger, by its link or by any door, and the answer is the one of a room that never was` |
| F123 | You invite people who are online. | Who’s Online | `tools/accept/30.mjs` |
| F124 | You accept an invitation, or decline it in silence. | Invitation to Chat | `test/chat/private.test.ts › B declines and the room hears nothing; B accepts a second invitation and enters; nobody else can` |
| F125 | You talk in two rooms at once. | Public Chat, Chat Room | `test/chat/talk.test.ts › two people talk in two rooms at the same time, and each line arrives once, in order, for both` |
| F126 | You see how many people are in a public room before you enter. | Bulletin Boards, Public Chat | `test/chat/talk.test.ts › tells the board the number of people of a public room, and nothing of a private one` |
| F127 | You send a line to the room. A reader who blocks you sees a hidden line. | Public Chat, Chat Room | `test/chat/talk.test.ts › one line, from the moment it is said to the moment the other page has it, takes less than two seconds` |
| F128 | You see who comes and who leaves. | Public Chat, Chat Room | `tools/accept/31.mjs` |
| F129 | You read older lines while new ones arrive, and the list stays where it is. | Public Chat, Chat Room | `tools/accept/29.mjs` |
| F132 | Choosing an attachment starts its upload. | New Message | `tools/accept/16.mjs` |
| F133 | Send waits until every file has arrived. | New Message | `test/files-page/parts.test.ts › Send waits for a file on its way or lost, and a refused file holds nothing` |
| F134 | You save an attached file. | Message, History | `tools/accept/19.mjs` |
| F135 | You see how far a file has gone, you can stop it, and the other windows still work. | New Message, File Library | `tools/accept/24.mjs` |
| F137 | You can resume an interrupted upload while its parts remain available. | New Message | `test/files/upload.test.ts › that is cut goes on from where it stopped, and arrives the same byte for byte` |
| F138 | You look at a picture, a film, a sound or a text in its own window. | viewers | `tools/accept/65.mjs` |
| F139 | You put a file in the library, with a description. | File Library | `tools/accept/24.mjs` |
| F140 | You download a file of the library. | File Library | `test/files/chain.test.ts › is in the library, for who may enter, and nobody reads who took it` |
| F142 | A file waits for approval, and readers cannot take it before. | File Library | `test/files/download.test.ts › opens for its author and who approves while it waits, and for the readers after the yes` |
| F151 | You tile, stack and cycle the windows. | View or Window menu | `test/shell/rules.test.ts › all the windows at once` |
| F152 | A list opens in its usual order, and you choose another one from the menu. | Sort | `tools/accept/73.mjs` |
| F165 | Your settings follow you to another computer. | Settings | `tools/accept/67.mjs` |
| F168 | You choose the size of the text. | Settings | `test/shell/on-the-page.test.ts › is the one that a person chose in Settings, once it is saved, and 100 % is the size of the board` |
| F172 | A message waits offline and the page tries again when you reconnect. | Offline | `tools/accept/39.mjs` |
| F176 | You answer in a conference without a network, and the answer waits. | Offline | `tools/accept/39.mjs` |
| F184 | You ask the board to connect and send now. | Offline | `tools/accept/77.mjs` |
| F185 | An address in a text becomes a link. | Message | `test/kit/words.test.ts › a link keeps its whole address, and leaves the full stop to the sentence` |
| F186 | A conference and a message have an address that you can give to somebody. | address of the browser | `tools/accept/01.mjs` |
| F191 | One letter opens a new message, and another opens what is chosen. | keyboard | `test/shell/tables.test.ts › are one letter each, never the same twice, and each one is a command of the menus` |
| F192 | One letter answers, sends or opens the History. | keyboard | `test/shell/tables.test.ts › are one letter each, never the same twice, and each one is a command of the menus` |
| F193 | One letter goes to the next unread message, follows the thread or sets a flag. | keyboard | `test/shell/tables.test.ts › are one letter each, never the same twice, and each one is a command of the menus` |
| F194 | One letter opens the Directory, and the letters can be switched off. | keyboard, View menu | `test/shell/on-the-page.test.ts › L opens the Directory, and with the letters switched off in the menu View it does nothing` |
| F196 | Messages, files and members live on the board. Changed member and conference records are scheduled for a night copy. | no window | `tools/accept/56.mjs` |
| F197 | The operator looks after the board in a browser. | Operator’s Console | `tools/accept/37.mjs` |
| F198 | The operator finds, suspends, restores and bars members. | Members | `test/ops/desk.test.ts › a ban bars the address, and a restore opens it again; nobody suspends their own account` |
| F199 | The operator gives a conference to somebody else to run. | Permissions | `tools/accept/28.mjs` |
| F201 | The operator sends a notice to everybody. | Notice to Everyone | `tools/accept/37.mjs` |
| F202 | The operator reads who decided what. | Log | `tools/accept/37.mjs` |
| F207 | An operator has the console, and nobody else finds it. | Operator’s Console | `tools/accept/37.mjs` |
| F215 | You write, talk, search and send a file at the same time. | several windows | `tools/accept/24.mjs` |
| F216 | The same account works on a phone, a tablet and a computer, in the look you choose. | Settings | `tools/accept/53.mjs` |
| F217 | A conference file requires both membership and permission to read the post. | File Library | `test/files/download.test.ts › asks for the account and for the right in the conference, at each download` |
| F218 | A role given by name can raise or lower the usual rights of a member. | Permissions | `test/conf/rights.test.ts › a member with no role of their own has what everybody has, and a visitor only what an operator opened` |
| F221 | The first messages of new members can wait for approval. | Operator’s Console | `test/conf/posts.test.ts › the first posts of a new member wait when the board asks for it, until one is approved` |
| F223 | You are in the Directory only if you ask for it. | Settings | `tools/accept/23.mjs` |
| F224 | An ordinary member needs a place to enter a private conference. | Bulletin Boards | `tools/accept/08.mjs` |
| F225 | A private conference can appear absent to someone without access. | Bulletin Boards | `test/conf/rights.test.ts › answers on every door exactly like one that never existed, to a member, an operator and a visitor` |
| F228 | A member with the reader role can read, search and download. | Permissions | `tools/accept/27.mjs` |
| F229 | A contributor writes, and removes their own messages. | Permissions | `test/conf-page/order.test.ts › lets an author take their own message away, and nobody approve what does not wait` |
| F230 | An approver reads what waits, then approves or refuses it. | conference | `test/conf/posts.test.ts › refused, its author gets the reason and the text, and nobody else learns of it` |
| F231 | A moderator removes the messages of others, in that conference alone. | conference | `tools/accept/28.mjs` |
| F233 | A controller changes the rights and the description, and never the words of others. | Permissions, About This Board | `tools/accept/27.mjs` |
| F234 | A controller sets individual and default member roles. An operator can grant visitors reading rights. | Permissions | `test/conf/rights.test.ts › every role on every act` |
| F235 | An approver opens a file before the readers can. | conference | `tools/accept/26.mjs` |
| F252 | A conference that lets visitors read also has a plain public page. | /c/ and its number | `test/public/pages.test.ts › an open conference gives its titles, and only those that are live` |
| F255 | You post in a conference from a browser, with a file. | New Message | `tools/accept/25.mjs` |
| F256 | You enter the public and the private rooms from a browser. | Public Chat, Chat Room | `tools/accept/30.mjs` |
| F261 | You have a calendar, and a conference can share one. | Calendar | `test/dates/shared.test.ts › who may approve writes in it, and each member with a place reads it in their own calendar` |
| F262 | You see a day, a week or a month, and move from one to the next. | Calendar | `test/dates-page/plan.test.ts › moves by a day, a week or a month, and keeps to the end of a short month` |
| F265 | You make an event from an empty hour or from the menu. | New Event | `tools/accept/33.mjs` |
| F266 | You change the start, and the end follows. | New Event | `test/dates-page/plan.test.ts › lets the end follow the start` |
| F270 | You invite people to an event, and they accept or decline. | New Event, MailBox | `tools/accept/33.mjs` |
| F278 | You sign in from a browser and find your Desktop. | Sign In | `tools/accept/02.mjs` |
| F279 | One click can be enough to open an icon. | Settings | `tools/accept/67.mjs` |
| F280 | You pick a name in the Directory and write to that person. | Directory, New Message | `tools/accept/74.mjs` |
| F281 | You answer and forward from a browser, with the quote and the files. | Reply, Forward | `test/mail/drafts.test.ts › a forward names the author, takes the files along, and answers nobody` |
| F283 | You choose a day of the month, and the calendar opens it. | Calendar | `test/dates-page/a-day.test.ts › a day of the month opens the calendar at that day` |
| F285 | You accept or decline an invitation to chat from a browser. | Invitation | `tools/accept/30.mjs` |
