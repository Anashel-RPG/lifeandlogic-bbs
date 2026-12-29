// follows: simple
// The history page. It is the only page that names the program that inspired the board, once, with the sentence on independence.
import { text, type ReadPaper } from './say';

export const HISTORY: ReadPaper = {
  title: 'The boards of the 1990s',
  parts: [
    { id: 'call', title: 'Calling a board', blocks: [
      text('Before the Web reached most homes, people met on bulletin board systems.',
        'A board was one computer with a modem, often in somebody’s basement, and you reached it by having your own computer call its telephone number.',
        'The first public one opened in Chicago in February 1978, built by two hobbyists after a snowstorm kept them at home.'),
      text('Many boards had a single telephone line, which meant that one person could be there at a time.',
        'You called, heard the busy tone, waited and called again.',
        'Once inside, you read what had been written since your last visit, answered, and hung up so that somebody else could come in.'),
    ] },
    { id: 'people', title: 'The person who ran it', blocks: [
      text('Each board had a system operator, whom everybody called the sysop.',
        'The sysop paid for the line, repaired the computer, chose the conferences and knew most of the callers by name.',
        'Because long-distance calls were expensive, the callers were often neighbours, and people who had met on a board could meet for coffee.'),
    ] },
    { id: 'windows', title: 'The boards with windows', blocks: [
      text('Most boards showed text that scrolled up the screen.',
        'In the 1990s some of them gave their callers icons, windows and a mouse, and schools, clubs and companies began to use them too.',
        'You had a desktop with a mailbox, you opened a conference like a folder, and a small flag told you what was new.',
        '{board} takes its inspiration from FirstClass, a program of that time.',
        '{board} is an independent project with its own name, code, words and pictures, and it has no link with the owner of that program.'),
    ] },
    { id: 'now', title: 'What we kept', blocks: [
      text('We kept the parts that made people stay: a place with a door, conferences with a purpose, messages in the order they were written, and an operator you can write to.',
        'The telephone line is gone, so everybody can come in at the same time.'),
    ] },
  ],
};
