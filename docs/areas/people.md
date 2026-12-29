# Directory and Profile

Members look somebody up in the **Directory** and open their name to see their profile. The profile also shows whether the reader has blocked that person. **My Profile** is where a member changes their own details.

## Files

| File | What it does |
|---|---|
| [people/directory.ts](../../workers/bbs/app/people/directory.ts) | Searches, and opens the person or conference that was chosen |
| [people/person.ts](../../workers/bbs/app/people/person.ts) and [people/profile.ts](../../workers/bbs/app/people/profile.ts) | The first shows a member’s profile. The second lets members edit their own |
| [people/doors.ts](../../workers/bbs/src/people/doors.ts) | Combines a member’s profile with the reader’s list of blocked people |
| [people/directory.ts](../../workers/bbs/src/people/directory.ts) and [people/person.ts](../../workers/bbs/src/people/person.ts) | The Directory finds the names, and the member’s object supplies the profile |

## Stored data

`Directory.names` holds the names that are taken. `Directory.people` and `Directory.words` are used for the list and the search. Each `Person` holds its own profile, online status and list of blocked people. See the [register](../../workers/bbs/stores.txt#L123-L133).

## Routes

`GET /api/people` is limited by the counter `find`. Other routes list the people who are online or blocked, read a profile (`GET /api/people/:id`), save one’s own (`PUT /api/people/me`) and block somebody. See the [list](../../workers/bbs/doors.txt#L18-L24).

## What happens when a member looks somebody up

1. They type part of a name. The window asks the Directory, which searches the members who are listed.
2. They open a person. The window sends that person’s number.
3. The route asks that person’s object for the profile, and the reader’s object for the list of blocked people, then combines the two. The picture has a [route of its own](files.md).

## Access and errors

Being listed and showing when you’re online are two separate choices. The Directory only lists members who ask for it, and a member who isn’t listed can still have a profile. If the account doesn’t exist, isn’t finished or is being deleted, the board answers that the profile doesn’t exist. Members can only edit their own profile.

## Tests

[people/directory.test.ts](../../test/people/directory.test.ts) covers reserved names and the search. [people/people.test.ts](../../test/people/people.test.ts) goes from a name to its profile.

## Where to start a change

- If somebody is missing from the results, check whether they chose to be listed, then the Directory.
- If a detail is missing from a profile, start with what the member’s object returns, then the window.

[All the area guides](README.md)
