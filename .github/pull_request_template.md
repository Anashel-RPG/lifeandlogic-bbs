## What changes

What will be different for the person using the board? If this is about a [feature](../docs/features.md) or a [roadmap idea](../ROADMAP.md), give its number.

## How you checked it

List what you did and what you saw, and say what you haven’t checked. [Before you send a change](../CONTRIBUTING.md#before-you-send-a-change) explains which checks to run.

- [ ] The commit passes `npm run check` and `node tools/scan.mjs --open`.
- [ ] Each new behaviour has a test that fails without it.
- [ ] Everything new that’s stored is described in its `stores.txt`, including what happens to it when an account is deleted.
- [ ] [The art credits](../ART.md) say where each new picture comes from.
