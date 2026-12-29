# The 130 features of version 1

This page lists what the board can do today. For each feature, it gives the window where you’ll find it and the test that checks it. The numbers come from a longer list of 285 things that the bulletin boards of the 1990s could do, as [the history page](history.md) explains. [The roadmap](../ROADMAP.md) lists the ones nobody has built yet.

To change a window, start with [the area guides](areas/README.md).

A [script](../tools/scan/features.mjs) checks that the numbers are complete and unique, and that the tests named here exist. It doesn’t run them. The files in `tools/accept` are acceptance tests, which use the board in a real browser, sometimes with several people. [Script 52](../tools/accept/52.mjs) compares pictures. [Choose a check](../CONTRIBUTING.md#choose-a-check) explains which tests you can run on your own computer.

## Released features

| Number | What you can do | Window | Test |
|---|---|---|---|
| F002 | The board has its own name, opening picture, icons and font. | Splash, every window | `tools/accept/52.mjs` |
| F004 | You see that the board is opening before the Desktop appears. | Splash | `tools/accept/52.mjs` |
| F006 | You stay signed in for 90 days. A visit during the last 30 days gives you 90 more. | Sign In | `test/sign/session.test.ts › is over ninety days after the last visit` |
| F009 | A shared link opens the right message or conference. | any window | `test/shell/rules.test.ts › opens at its address, and the way back after the sign-in is the same address` |
| F010 | You join with an email address and choose your nickname. | Sign In, Choose your nickname | `test/sign/sign-in.test.ts › brings somebody new in with one click, and the name opens the board` |
| F011 | You can read a conference without an account if it’s open to visitors. | Desktop, Bulletin Boards | `tools/accept/01.mjs` |
| F014 | You can be signed in on two devices at once. | Session Status | `tools/accept/05.mjs` |
| F017 | You see where you are signed in, and since when. | Session Status | `tools/accept/05.mjs` |
| F018 | You sign out of this device. | File menu | `test/sign/session.test.ts › signs out here: the cookie goes, the session ends, and the other device stays` |
| F022 | You can end one session, or all of them except this one. | Session Status | `test/sign/end-sessions.test.ts › ends one session and leaves the others, then ends all the others and leaves this one` |
| F023 | You open an icon in its own window. | Desktop | `tools/accept/06.mjs` |
| F024 | You read the news and the help of the board. | News, Help | `tools/accept/06.mjs` |
| F026 | The top of a window shows its name and how many items are new. | every list | `tools/accept/73.mjs` |
| F027 | A list says that it’s loading until its contents arrive. | every list | `tools/accept/54.mjs` |
| F030 | Unread messages have a flag and the word “unread”. | MailBox, conferences | `tools/accept/09.mjs` |
| F032 | The most common commands are in a floating palette. | Early look | `tools/accept/71.mjs` |
| F033 | You can sort a list by any of its headings, in both directions. | MailBox, conferences | `test/conf-page/feed.test.ts › gives every row once in the order of a heading, both ways` |
| F034 | You see the list of conferences available to you. | Directory, Bulletin Boards | `test/board/tree.test.ts › gives a member every conference of the tree, and somebody with no account only those that a visitor may read` |
| F035 | When you’re given access to a private conference, it appears on your Desktop. | Desktop | `test/desk/desk.test.ts › a place shows on the Desktop with the newest number, and every page hears that the right changed` |
| F036 | You read what a conference is about. | About This Board | `test/conf/rights.test.ts › is browsed with its description when it is open, and one inside another says so` |
| F037 | You write a message from inside a conference, already addressed to it. | New Message | `tools/accept/09.mjs` |
| F038 | You put a shortcut on the Desktop, with the same unread flag as the original. | Desktop | `tools/accept/07.mjs` |
| F039 | You remove a shortcut, and the original stays as it was. | Desktop | `test/desk/desk.test.ts › one for each thing, with the drawing chosen, and removing it leaves the unread state as it is` |
| F041 | You can be allowed to read a conference without being allowed to write in it. | Permissions | `tools/accept/27.mjs` |
| F042 | While a message waits for approval, readers only see its title. | conference | `test/conf/posts.test.ts › shows the title of what waits and nothing else, on every way to it` |
| F043 | The messages you receive and send are in the same MailBox. | MailBox | `tools/accept/15.mjs` |
| F044 | Opening a message removes its unread flag, and you can put it back. | MailBox, conferences | `tools/accept/11.mjs` |
| F045 | You mark a whole conference as read. | Bulletin Boards menu | `test/desk/rules.test.ts › « all » clears what came before it and leaves a later flag alone` |
| F046 | You go from one unread message to the next. | Next Unread | `tools/accept/11.mjs` |
| F047 | A message shows its sender, recipients and date above the text. | Message | `tools/accept/15.mjs` |
| F048 | You can move forward and back through one discussion. | Next in Thread, Previous in Thread | `tools/accept/10.mjs` |
| F049 | The subject counts the replies: Re, then Re(2). | Message | `test/mail/rules.test.ts › counts the answers: Re, then Re(2), then Re(3), whatever wrote the mark` |
| F050 | You search members, conferences and members’ BBSs in one list. | Directory, names of a message | `tools/accept/74.mjs` |
| F051 | You find a member by parts of their name, in any order. | Directory | `test/people/directory.test.ts › are found by parts of the words, in any order and without accents, and the list grows shorter at each letter` |
| F052 | You type part of a name, and the board completes it. | New Message | `tools/accept/13.mjs` |
| F053 | When part of a name matches two people, the board asks which one. | New Message | `tools/accept/13.mjs` |
| F054 | You can choose the recipients in the Directory. | Directory | `tools/accept/74.mjs` |
| F055 | You can send a blind copy, which only you and that reader can see. | New Message, History | `tools/accept/15.mjs` |
| F062 | You write your profile and choose a picture for it. | My Profile | `test/people/people.test.ts › own pictures, and refuses any other file` |
| F063 | You open a profile from a member’s linked name. | Profile | `tools/accept/22.mjs` |
| F064 | You see who is online among the people who chose to show it. | Public Chat, Directory | `test/people/directory.test.ts › say who is here only for those who chose to show it` |
| F067 | You write a message with a subject, recipients and a text. | New Message | `tools/accept/12.mjs` |
| F068 | Your draft is saved while you write. | New Message | `tools/accept/12.mjs` |
| F069 | You close a draft, and the board asks whether to send it, keep it or discard it. | New Message | `tools/accept/12.mjs` |
| F070 | A message that has been sent shows its date, and it’s no longer a draft. | MailBox | `tools/accept/17.mjs` |
| F071 | You can see that a message is waiting, then that it was sent. | MailBox, Offline | `tools/accept/39.mjs` |
| F072 | You undo and redo what you typed. | New Message | `test/mail-page/pen.test.ts › takes back what was typed together, then gives it again` |
| F077 | You can write in Japanese, and find a word inside a sentence. | every text, Find | `test/search/fold.test.ts › Japanese, Chinese and Korean are found inside a sentence` |
| F088 | You can mark a message as urgent, normal or bulk. | New Message, MailBox | `tools/accept/19.mjs` |
| F092 | You can see what happened to a message and when, such as when each person received and read it. | History | `tools/accept/19.mjs` |
| F093 | You can see who downloaded a file from your private message. | History | `test/files/chain.test.ts › goes to who receives the letter, tells the sender once, and ends with the last of the two` |
| F094 | You can take back a message from everyone who hasn’t moved it to a folder. | Unsend | `tools/accept/20.mjs` |
| F095 | The board says which copies it could not take back. | History | `tools/accept/20.mjs` |
| F099 | The board tells you when a message arrives, without moving what you’re reading. | Desktop | `tools/accept/43.mjs` |
| F101 | **Reply** answers a post in its conference, and a private message to its author. | Reply | `tools/accept/14.mjs` |
| F102 | You can answer everybody. | Reply to All | `tools/accept/14.mjs` |
| F103 | You can answer only the sender, or only the conference. | Reply to Sender, Reply to Board | `test/mail/rules.test.ts › a post: its author, its conference, or both` |
| F105 | You can quote the message in your answer. | Reply with Quote | `test/mail/rules.test.ts › quotes each line, and a quote again` |
| F106 | You can forward a message with its files. | Forward | `test/mail/drafts.test.ts › a forward names the author, takes the files along, and answers nobody` |
| F108 | You make a folder in your MailBox and move messages into it. | MailBox | `tools/accept/20.mjs` |
| F109 | Before you delete a folder, the board tells you what’s in it. | MailBox | `tools/accept/21.mjs` |
| F111 | You can restore a message from the Trash for 30 days. | Trash | `tools/accept/21.mjs` |
| F114 | You can search everything you’re allowed to read, or only the current conference and the ones inside it. | Find | `test/search/door.test.ts › « here » holds the conference and those inside it` |
| F119 | You can go from one result to the next, and see where each one comes from. | Search results | `tools/accept/32.mjs` |
| F122 | You open a private chat. | Public Chat, Chat Room | `test/chat/private.test.ts › is not found by a stranger, by its link or by any door, and the answer is the one of a room that never was` |
| F123 | You invite people who are online. | Who’s Online | `tools/accept/30.mjs` |
| F124 | You can accept an invitation, or decline it without the other person being told. | Invitation to Chat | `test/chat/private.test.ts › B declines and the room hears nothing; B accepts a second invitation and enters; nobody else can` |
| F125 | You can chat in two rooms at once. | Public Chat, Chat Room | `test/chat/talk.test.ts › two people talk in two rooms at the same time, and each line arrives once, in order, for both` |
| F126 | You see how many people are in a public room before you enter. | Bulletin Boards, Public Chat | `test/chat/talk.test.ts › tells the board the number of people of a public room, and nothing of a private one` |
| F127 | You can write a line in the room. If a reader has blocked you, your line is hidden from them. | Public Chat, Chat Room | `test/chat/talk.test.ts › one line, from the moment it is said to the moment the other page has it, takes less than two seconds` |
| F128 | You see who enters and who leaves. | Public Chat, Chat Room | `tools/accept/31.mjs` |
| F129 | You can read older lines while new ones arrive, and the list doesn’t move. | Public Chat, Chat Room | `tools/accept/29.mjs` |
| F132 | Choosing an attachment starts its upload. | New Message | `tools/accept/16.mjs` |
| F133 | **Send** waits until every file is uploaded. | New Message | `test/files-page/parts.test.ts › Send waits for a file on its way or lost, and a refused file holds nothing` |
| F134 | You save an attached file. | Message, History | `tools/accept/19.mjs` |
| F135 | You can follow the progress of an upload, stop it, and use the other windows in the meantime. | New Message, File Library | `tools/accept/24.mjs` |
| F137 | You can continue an upload that was interrupted, as long as its parts are still there. | New Message | `test/files/upload.test.ts › that is cut goes on from where it stopped, and arrives the same byte for byte` |
| F138 | You can open a picture, video, sound or text file in its own window. | viewers | `tools/accept/65.mjs` |
| F139 | You put a file in the library, with a description. | File Library | `tools/accept/24.mjs` |
| F140 | You download a file of the library. | File Library | `test/files/chain.test.ts › is in the library, for who may enter, and nobody reads who took it` |
| F142 | A file can wait for approval, and readers can’t download it until then. | File Library | `test/files/download.test.ts › opens for its author and who approves while it waits, and for the readers after the yes` |
| F151 | You tile, stack and cycle the windows. | View or Window menu | `test/shell/rules.test.ts › all the windows at once` |
| F152 | A list opens in its usual order, and you can choose another one from the menu. | Sort | `tools/accept/73.mjs` |
| F165 | Your settings follow you to another computer. | Settings | `tools/accept/67.mjs` |
| F168 | You choose the size of the text. | Settings | `test/shell/on-the-page.test.ts › is the one that a person chose in Settings, once it is saved, and 100 % is the size of the board` |
| F172 | A message you send offline waits, and the page sends it when you reconnect. | Offline | `tools/accept/39.mjs` |
| F176 | You can answer in a conference while offline, and your answer waits until you reconnect. | Offline | `tools/accept/39.mjs` |
| F184 | You ask the board to connect and send now. | Offline | `tools/accept/77.mjs` |
| F185 | An address in a text becomes a link. | Message | `test/kit/words.test.ts › a link keeps its whole address, and leaves the full stop to the sentence` |
| F186 | Each conference and message has an address that you can share. | address of the browser | `tools/accept/01.mjs` |
| F191 | One key opens a new message, and another opens the selected item. | keyboard | `test/shell/tables.test.ts › are one letter each, never the same twice, and each one is a command of the menus` |
| F192 | Single keys reply, send or open the History. | keyboard | `test/shell/tables.test.ts › are one letter each, never the same twice, and each one is a command of the menus` |
| F193 | Single keys go to the next unread message, follow the discussion or change the unread flag. | keyboard | `test/shell/tables.test.ts › are one letter each, never the same twice, and each one is a command of the menus` |
| F194 | One key opens the Directory. You can turn these single-key commands off. | keyboard, View menu | `test/shell/on-the-page.test.ts › L opens the Directory, and with the letters switched off in the menu View it does nothing` |
| F196 | The board stores the messages, files and members. When a member’s data or a conference changes, a nightly backup is planned. | no window | `tools/accept/56.mjs` |
| F197 | The operator runs the board from a browser. | Operator’s Console | `tools/accept/37.mjs` |
| F198 | The operator finds, suspends, restores and bars members. | Members | `test/ops/desk.test.ts › a ban bars the address, and a restore opens it again; nobody suspends their own account` |
| F199 | The operator can put somebody else in charge of a conference. | Permissions | `tools/accept/28.mjs` |
| F201 | The operator sends a notice to everybody. | Notice to Everyone | `tools/accept/37.mjs` |
| F202 | The operator can read who decided what. | Log | `tools/accept/37.mjs` |
| F207 | Only operators can see the console. | Operator’s Console | `tools/accept/37.mjs` |
| F215 | You can write, chat, search and send a file at the same time. | several windows | `tools/accept/24.mjs` |
| F216 | The same account works on a phone, a tablet and a computer, in the look you choose. | Settings | `tools/accept/53.mjs` |
| F217 | To open a file in a conference, you need to be a member and to be allowed to read the post. | File Library | `test/files/download.test.ts › asks for the account and for the right in the conference, at each download` |
| F218 | A role given to one person can allow more or less than the general role. | Permissions | `test/conf/rights.test.ts › a member with no role of their own has what everybody has, and a visitor only what an operator opened` |
| F221 | The first messages of new members can wait for approval. | Operator’s Console | `test/conf/posts.test.ts › the first posts of a new member wait when the board asks for it, until one is approved` |
| F223 | You’re only listed in the Directory if you ask to be. | Settings | `tools/accept/23.mjs` |
| F224 | A member has to be given access to a private conference before they can enter it. | Bulletin Boards | `tools/accept/08.mjs` |
| F225 | A private conference can be invisible to people who don’t have access. | Bulletin Boards | `test/conf/rights.test.ts › answers on every door exactly like one that never existed, to a member, an operator and a visitor` |
| F228 | A member with the reader role can read, search and download. | Permissions | `tools/accept/27.mjs` |
| F229 | A contributor can write, and remove their own messages. | Permissions | `test/conf-page/order.test.ts › lets an author take their own message away, and nobody approve what does not wait` |
| F230 | An approver reads the waiting messages, then approves or refuses them. | conference | `test/conf/posts.test.ts › refused, its author gets the reason and the text, and nobody else learns of it` |
| F231 | A moderator can remove other people’s messages, in that conference only. | conference | `tools/accept/28.mjs` |
| F233 | A controller can change the roles and the description, but not what other people wrote. | Permissions, About This Board | `tools/accept/27.mjs` |
| F234 | A controller chooses the general role and the role of each person. An operator can open the conference to visitors. | Permissions | `test/conf/rights.test.ts › every role on every act` |
| F235 | An approver can open a file before it’s approved. | conference | `tools/accept/26.mjs` |
| F252 | A conference that’s open to visitors also has a plain public page. | /c/ and its number | `test/public/pages.test.ts › an open conference gives its titles, and only those that are live` |
| F255 | You can post in a conference from a browser, with a file. | New Message | `tools/accept/25.mjs` |
| F256 | You can enter public and private chat rooms from a browser. | Public Chat, Chat Room | `tools/accept/30.mjs` |
| F261 | You have a calendar, and a conference can share one. | Calendar | `test/dates/shared.test.ts › who may approve writes in it, and each member with a place reads it in their own calendar` |
| F262 | You can see a day, a week or a month, and move to the next or previous one. | Calendar | `test/dates-page/plan.test.ts › moves by a day, a week or a month, and keeps to the end of a short month` |
| F265 | You can create an event from an empty hour or from the menu. | New Event | `tools/accept/33.mjs` |
| F266 | When you change the start of an event, the end moves with it. | New Event | `test/dates-page/plan.test.ts › lets the end follow the start` |
| F270 | You invite people to an event, and they accept or decline. | New Event, MailBox | `tools/accept/33.mjs` |
| F278 | You sign in from a browser and find your Desktop. | Sign In | `tools/accept/02.mjs` |
| F279 | You can choose to open icons with a single click. | Settings | `tools/accept/67.mjs` |
| F280 | You pick a name in the Directory and write to that person. | Directory, New Message | `tools/accept/74.mjs` |
| F281 | You can answer and forward from a browser, with the quote and the files. | Reply, Forward | `test/mail/drafts.test.ts › a forward names the author, takes the files along, and answers nobody` |
| F283 | You can click a day of the month to open it. | Calendar | `test/dates-page/a-day.test.ts › a day of the month opens the calendar at that day` |
| F285 | You accept or decline an invitation to chat from a browser. | Invitation | `tools/accept/30.mjs` |
