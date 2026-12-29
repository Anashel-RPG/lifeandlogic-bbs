# The looks

## Sheet order

[The index](index.css) imports eleven sheets in this order. Later rules win when their other priorities and specificity match.

| Sheets | Purpose |
|---|---|
| [Base](base.css), [controls](controls.css) | These start with the model’s dimensions and add the controls of version 1. |
| [Stripes](stripes.css), [Office](office.css), [Early](early.css) | These draw the three looks. |
| [Phone](phone.css), [wide](wide.css) | These cover widths below 700 pixels, large screens and touch on tablets. |
| [Paper](paper.css), [dress](dress.css) | These style plain pages and the colours of a member’s BBS. |
| [Talks](talks.css), [portal](portal.css) | These draw discussions and previews, then the portal folders. |

## Adding a control

- Set the look on `#stage`. Use the same nodes for all three looks. The shell supplies the title bar.
- Put shared rules and colours in the sheets. The portal [map](../portal/map.ts) and [film](../portal/paint.ts) also draw colours on a canvas.
- Use the style object for dimensions and placement, including window coordinates, `--split`, `--vv`, `--read`, `--flag` and `--week`. Notices set `--height` and `--shown`. The portal sets `--edge` and `--done`.
- In `:where(.stripes) .x`, the look adds no specificity. Keep new rules at one class.
- The words are in the page. A state has a word, a shape, then a colour. One word is in a sheet: `controls.css` writes « (you) » after the name in a line of `mine`.
- [CONTRIBUTING.md](../../../../CONTRIBUTING.md) says what the model and version 1 are.
  The model is not in this repository, so `tools/pixel.mjs`, which compares the scenes with it, does not run on a copy of the repository.
- `tools/pixel/sampler.mjs` draws every control below in the three looks and on the phone. Its HTML is in
  `tools/pixel/controls.mjs`: copy from there.

## The stage

This partial sketch follows the [shell](../shell/index.ts). The [background](../desk/ground.ts) has its own icons behind the windows. The phone sheet hides it and the palette.

```html
<div id="stage" class="stripes">
  <a class="skip" href="#windows">Skip to the open window</a>
  <div id="menubar" role="menubar"><button class="bare" role="menuitem" aria-haspopup="menu" aria-expanded="false">File</button>… <small>Life and Logic BBS</small></div>
  <div id="notice" class="banner" role="status"></div>        <!-- hidden while empty -->
  <div id="ground"></div>
  <div id="windows" tabindex="-1"></div>
  <div id="palette" role="toolbar"><button class="grip" aria-label="Move the palette"></button><button class="tool">…</button></div>   <!-- Early only -->
  <div id="menu" role="menu" hidden></div>
</div>
```

On a phone, `#menubar` is one bar: `<button class="back">Back</button><b><i class="glyph">…</i><span>Title</span></b><button class="more" aria-haspopup="menu">Menu</button>`.
`#menu.sheet` is the menu of one thing and rises from the bottom. `#menu.sheet.drawer` is all the menus: it comes from the right and takes the whole place under the bar, with
`<p class="cmd-group">File</p>` before each group, and the button of the bar says « Close ». A small button of a phone keeps the room of a finger in a layer that nobody sees (`::after`).

A line of a menu: `<button class="cmd" role="menuitem"><span>Reply</span><span class="shortcut">R</span></button>`. `separated` draws a line above it, `over` lights it,
`aria-disabled="true"` shows it as unavailable, `aria-checked="true"` puts a check mark.

## A window

```html
<section class="window active" id="w-mail" data-win="mail" aria-label="MailBox" tabindex="-1">
  <div class="title">… <b><i class="glyph">…</i><span>MailBox</span></b> …</div>     <!-- the glyph in Stripes only -->
  <div class="toolbar"><button class="tool" aria-label="Reply">glyph</button>…</div>
  <!-- aria-disabled="true" on a .tool: the command cannot act now, and its picture is grey and pale -->
  <div class="summary">MailBox <b>2 unread</b><span data-member>Name</span></div>
  <div class="content">the screen</div>
  <div class="status" role="status">Sending…</div>                                    <!-- absent when it says nothing -->
  <div class="bottom"><span>Life and Logic BBS</span><i></i></div>
</section>
```

| Class of `.window` | What it shows |
|---|---|
| `active` | the front window. On a phone, the only one that shows |
| `shaded` · `small` · `zoomed` | rolled up (Stripes) · 240 × 28, its title only · no style, the shell sets the box |
| `moving` · `sizing` | a dashed line while the keyboard moves or sizes it |
| `turn-out` · `turn-in` | the sign-in card turns: the front leaves in 160 ms, then the back comes in 200 ms |

`.veil`, just before a modal window, shades what is behind. A question of the kit is `dialog.question > section.window.active[data-win=question]`, 380 px wide, and shades by
itself. `data-win` changes a few measures: `desktop`, `directory`, `login`, `settings`, `offline`, `access`, `results`, `icons`, `splash`.

## An icon

`<i class="glyph" aria-hidden="true"><img src="…" alt=""></i>`: 48 px alone, 21 in a tool, 19 in a row, 34 in a form, 40 in `.panelhead`, 32 in the library. Unread: add `<i
class="signal"></i>` inside it, and say « unread » in the name of the row.

## The model's blocks

| Block | Structure |
|---|---|
| Icons | `.grid > button.cell[data-item] > i.glyph + span`. Chosen: `selected` and `aria-pressed="true"`. A long word breaks inside its cell |
| Moving line under them | `.divider`, `role="separator"`, `tabindex="0"` |
| Icons over a list | `.content.parted > .grid + .divider + .below`. On a computer each part scrolls by itself. On a phone the whole page does |
| The edge of a phone | `--low` is the room of the phone's own bar. What stands last in a window takes it in its padding, so its colour goes down to the edge |
| List | `.cols > span × 5`, then `button.row[data-item] > span × 5`: icon, name, size, subject, date |
| Message | `.panel > b + span` pairs, `.text`, `.attachment > i.glyph + name + button` |
| Form | `.form > label > (words) + input`. `.panelhead > i.glyph + div > b + p` at its top. `.bar > button` at its foot, the main one with `default`. That foot stays in sight over a long form |
| Form that fills the window | `.form.tall`, and `label.tall > textarea` for the part that grows. `.grow` in a `.bar` takes the room |
| Note · choice | `p.note` · `label.choice > input[type=checkbox] + words` |
| Table | `table`, inside `.form` it takes a frame |
| Library | `table.library` (four cells: icon, `b` + `small`, person, act), `.filefoot`, `.file-action` for a link or for a label with a file input inside |
| Viewer | `.media-view.image` or `.video` or `.audio` or `.text` `> .media-body + .media-actions`. A text is `pre.text` in the body |
| Choice of an icon | `.icon-tools`, `.icon-bank > button.bare[aria-pressed] > i.glyph + span`, `.bar.browse` |
| Splash | `button.flat > span.splash > span.sky > (img.coast + span.wordmark > b + small)`, then `span.connection` |

A `button` is a push button by itself. Plain ones use a class such as `bare` (words only), `byline` (a name that opens a profile), `cell`, `row`, `cmd`, `tool`, `sort`, `date`, `others`.

## What version 1 adds

**Headings that sort.** `<span role="columnheader" aria-sort="ascending"><button class="sort" data-go="sort">Name</button></span>` inside `.cols`. The arrow follows `aria-sort`. In
its first order a list has no `aria-sort` and no arrow, as in the model.

**Lists with other columns.** Put `c2`, `c3`, `c4` or `c5` on the node that holds `.cols` and the rows. The first column is the icon, then that many columns. On a phone the first
one takes a line and the others stand under it. `.rest > button` asks for the rows that follow. In a conference on a phone, the headings, the ways of the discussions and
the filter are one row of `.order`: `.open-filter` opens the field in its place (`filtering`), and `select.pick-order` holds every order. A removed row takes `gone`.

**A state.** `<span class="badge" data-state="pending">waiting for approval</span>`. States: `pending`, `unsent`, `waiting`, `offline`, `online`, `suspended`, `unread`, `urgent`.
In a row, inside one of its spans, with the text beside it in `<span class="cut">`.

**Tree.** One node for each level:

```html
<ul class="tree" role="tree" aria-label="Conferences">
  <li role="treeitem" aria-expanded="true" aria-selected="false" tabindex="-1" data-item="conf:c-1">
    <div class="leaf"><i class="twist"></i><i class="glyph">…</i><span>Harbour</span><b class="tally">3 unread</b></div>
    <ul role="group"><li role="treeitem" …>…</li></ul>
  </li>
</ul>
```

A leaf with nothing inside has no `aria-expanded`, and keeps its empty `.twist`.

**Tabs.** `<div class="tabs" role="tablist"><button class="tab" role="tab" aria-selected="true">…</button></div>`, then the `.form` or the list.

**Radio buttons and groups.** `<fieldset class="choices"><legend>…</legend><label class="choice"><input type="radio" …><span>Words<small>more</small></span></label></fieldset>`.
`fieldset.group` draws a frame around some fields. Pairs of a name and a value: `dl.pairs > dt + dd`.

**A field in error.** `aria-invalid="true"` on the field, `<span class="wrong" id="…">What happened, what to do.</span>` in the label after it, and `aria-describedby`. A hint is a
`small` in the label.

**Names in a To field.** `<div class="names"><span class="name"><span>Jo Park</span><button aria-label="Remove Jo Park"></button></span><input name="to" role="combobox" …></div>`.
The people proposed: `<ul class="suggest" role="listbox"><li role="option" aria-selected="true"><span>Name</span><small>Harbour Point</small></li></ul>`, inside `.names`, after the
field.

**How far a file is.** `<div class="transfer"><i class="glyph">…</i><b>photo.jpg</b><small>3.1 of 8 MB</small><progress max="100" value="38"
aria-label="photo.jpg"></progress><button>Stop</button></div>`. A `progress` with no `value` moves by itself. A stop is told by a `p.wrong` in its place, with a `label.file-action`
under it to choose the file again. A card being filled is `.adding > .transfer + .form`.

**Two parts.** `<div class="split"><div class="pane">…</div><div class="splitter" role="separator" aria-orientation="vertical" aria-valuenow="220" tabindex="0"></div><div
class="pane">…</div></div>`. The style object sets `--split`. On a phone the first part shows, and the second one with `data-side="item"`.

**Dates.** `.span` is the bar over them: buttons, `h2`, and the choice of day, week or month with `aria-pressed`.
- Week: `.week.full > table`, one row for each hour, `th` for the days with a `small` for the date, `aria-current="date"` on today. An event is `button.bare.event.e0` to `e4` in
  the cell of its first hour, with `rowspan` on the cell for its length. Two in one cell share it.
- Day: `.week.day`, with two columns.
- Month: `table.month`, `td` or `td.other` `> button.date + button.bare.event + button.others`. `--week` is the height of one week, when the window has less room than usual.
- Phone: day, month, and in place of the week `ol.agenda > li > h3 + button.bare.event`. A week does not fit in 375 px.
- An answer that is missing: `data-state="waiting"` on the event, and the word in its `small`. Refused: `data-state="no"`.

**What is said.** `.banner > p + button`, at the top of `.content` or in `#notice`. `data-kind="calm"` for what is only good to know.

**Nothing, busy, wrong.** `.empty > i.glyph + p + button` (one act). `.busy[role=status] > i > b`, then `span` with the words. `.fault[role=alert] > p + button`.

**Talk.** `.chatlog[role=log] > .line > time + button.byline + p + button` (the last one, `bare`, opens the acts of the line). `mine`, `data-state="waiting"`. What the room says:
`.said`. New lines while one reads older ones: `button.fresh` under the log.

A line that is chosen: `selected`. The rooms above the talk: `.rooms`, or `.rooms.grow`, around a list. The names in a `.bar > b` are `button.byline`, in bold and with no line.

**In a text.** `.quote`, links, `img.shown`. A picture of a person: `img.portrait`.

**The word that was looked for.** `<mark>` in a row or a note, or the browser's own highlight under the name `found`.

**For a reader of the screen only**: `.sr`. The live line of the page: `#say`.

## Sizes

- Targets are 24 px at least, 44 px on a phone and with a finger on a tablet. The boxes of a Stripes title bar draw 12 px and answer on 20 px, as in the model: the menus give the same acts.
- The marks of a month on a phone are smaller, and the date above them opens the day.
- A name inside a sentence (`.byline`) keeps the height of its line. It answers on 5 px more above and below.
- Text is 13 px as in the model, 16 px on a phone. `--read` changes the text that a person reads or writes.
- Focus shows as a line of 2 px. A window that takes the focus shows its active title bar and no line.
- `prefers-reduced-motion` stops every movement. `forced-colors` turns our backgrounds into lines and the system's own colours.
