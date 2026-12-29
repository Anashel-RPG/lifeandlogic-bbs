# Directory and Profile

Find a listed member in **Directory** and open their name. The profile shows the current details and the reader’s own block status. Use **My Profile** to change your details.

## Files

| File | Purpose |
|---|---|
| [people/directory.ts](../../workers/bbs/app/people/directory.ts) | It searches and opens the selected person or conference. |
| [people/person.ts](../../workers/bbs/app/people/person.ts) and [people/profile.ts](../../workers/bbs/app/people/profile.ts) | The first displays a member. The second edits the current member’s profile. |
| [people/doors.ts](../../workers/bbs/src/people/doors.ts) | It combines the selected member’s profile with the caller’s block list. |
| [people/directory.ts](../../workers/bbs/src/people/directory.ts) and [people/person.ts](../../workers/bbs/src/people/person.ts) | The Directory maintains the lookup. The member object supplies the profile. |

## Data owner

`Directory.names` records reserved names. `Directory.people` and `Directory.words` support listings. Each `Person` owns its profile, presence and blocks. See the [store register](../../workers/bbs/stores.txt#L123-L133).

## Doors

`GET /api/people` counts `find`. The member routes also cover online and blocked lists, `GET /api/people/:id`, `PUT /api/people/me` and changes to blocks. See the [door table](../../workers/bbs/doors.txt#L18-L24).

## From the click to the store

1. Type part of a name. The Directory window asks for matches and the server queries the listed members.
2. Open a person row. The window sends the selected number to the profile door.
3. The door asks that person’s object for the current profile and the reader’s object for blocks. It adds the reader’s block status to the response. A stored picture has its own [file route](files.md).

## Protection

Listing and showing online status are separate choices. The Directory lists members who opt in. A member can have a profile without appearing in that list. A missing, unfinished or departing account gives a missing profile. Editing uses the session owner.

## Tests

[people/directory.test.ts](../../test/people/directory.test.ts) checks name reservation and matching. [people/people.test.ts](../../test/people/people.test.ts) follows a name to the profile.

## Where to start a change

For a missing search result check listing preferences and the Directory. For a missing profile field start with the member’s response and the display window.

[All areas and shared files](README.md)
