# Visual themes

The board has three visual themes, called looks in the code: Stripes, Office and Early. This page describes their style sheets and the HTML that each control expects. For the functions that build this HTML, see the [interface kit](../kit/README.md).

“The model” is the original drawing of the page, without a server. “Version 1” means the features already released. The model isn’t in this repository, so you can’t run `tools/pixel.mjs`, which compares the screens with it.

## Order of the style sheets

[The index](index.css) imports eleven sheets in this order. When two rules have the same weight, the later one wins.

| Sheets | What they cover |
|---|---|
| [Base](base.css), [controls](controls.css) | The sizes of the model, then the controls of version 1 |
| [Stripes](stripes.css), [Office](office.css), [Early](early.css) | The three looks |
| [Phone](phone.css), [wide](wide.css) | Screens under 700 pixels wide, then large screens and touch on tablets |
| [Paper](paper.css), [dress](dress.css) | Plain pages, and the colours of a member’s BBS |
| [Talks](talks.css), [portal](portal.css) | Discussions and previews, then the portal folders |

## Adding a control

- **Use the same HTML for the three looks.** The look is a class on `#stage`. The shell adds the title bar.
- **Put rules and colours in the style sheets.** The portal’s [map](../portal/map.ts) and [film](../portal/paint.ts) are exceptions, because they also draw on a canvas.
- **Set only sizes and positions from the code,** through the style object. These are the coordinates of the windows, `--split`, `--vv`, `--read`, `--flag` and `--week`, then `--height` and `--shown` for notices, and `--edge` and `--done` for the portal.
- **Keep new rules at one class.** In `:where(.stripes) .x`, the look adds no weight to the rule.
- **Show each status with a word and a shape, then a colour,** because some readers can’t tell the colours apart. Text belongs in the page. The only word in a style sheet is « (you) », which `controls.css` writes after the member’s own name in chat.

`tools/pixel/sampler.mjs` draws every control below, in the three looks and on a phone. You can copy its HTML from `tools/pixel/controls.mjs`. See [Contributing](../../../../CONTRIBUTING.md) for the checks to run.

## The page around the windows

This is a simplified version of what the [shell](../shell/index.ts) builds. The [background](../desk/ground.ts) has its own icons, behind the windows. A phone shows neither the background nor the palette.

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

**On a phone,** `#menubar` is a single bar: `<button class="back">Back</button><b><i class="glyph">…</i><span>Title</span></b><button class="more" aria-haspopup="menu">Menu</button>`.

- `#menu.sheet` is the menu of one item, and slides up from the bottom.
- `#menu.sheet.drawer` holds all the menus. It slides in from the right and fills the space under the bar, with `<p class="cmd-group">File</p>` before each group. The button in the bar then says « Close ».
- Small buttons have an invisible layer (`::after`) that makes them large enough for a finger.

**A menu command** is `<button class="cmd" role="menuitem"><span>Reply</span><span class="shortcut">R</span></button>`. Add `separated` for a line above it and `over` to highlight it. `aria-disabled="true"` shows it as unavailable, and `aria-checked="true"` adds a check mark.

## A window

```html
<section class="window active" id="w-mail" data-win="mail" aria-label="MailBox" tabindex="-1">
  <div class="title">… <b><i class="glyph">…</i><span>MailBox</span></b> …</div>     <!-- the glyph in Stripes only -->
  <div class="toolbar"><button class="tool" aria-label="Reply">glyph</button>…</div>
  <!-- aria-disabled="true" on a .tool: the command isn't available now, and its icon is pale gray -->
  <div class="summary">MailBox <b>2 unread</b><span data-member>Name</span></div>
  <div class="content">the screen</div>
  <div class="status" role="status">Sending…</div>                                    <!-- left out when there's nothing to say -->
  <div class="bottom"><span>Life and Logic BBS</span><i></i></div>
</section>
```

| Class of `.window` | What it shows |
|---|---|
| `active` | The window in front. On a phone, it’s the only one you see |
| `shaded` · `small` · `zoomed` | Rolled up, in Stripes · reduced to its title, 240 × 28 · enlarged, with a size set by the shell and no style of its own |
| `moving` · `sizing` | A dashed line while the keyboard moves or resizes it |
| `turn-out` · `turn-in` | The sign-in card turns over: the front disappears in 160 ms, then the back appears in 200 ms |

Put `.veil` just before a modal window to darken what’s behind it. A question from the kit is `dialog.question > section.window.active[data-win=question]`. It’s 380 px wide and darkens the background on its own. These values of `data-win` change a few sizes: `desktop`, `directory`, `login`, `settings`, `offline`, `access`, `results`, `icons`, `splash`.

## An icon

An icon is `<i class="glyph" aria-hidden="true"><img src="…" alt=""></i>`. It’s 48 px on its own, 21 in a toolbar, 19 in a row, 34 in a form, 40 in `.panelhead` and 32 in the library. For an unread item, add `<i class="signal"></i>` inside it, and include « unread » in the name of the row.

## Controls from the model

| Block | Structure |
|---|---|
| Icons | `.grid > button.cell[data-item] > i.glyph + span`. A selected icon has `selected` and `aria-pressed="true"`. Long words wrap inside the cell |
| Movable divider under them | `.divider`, `role="separator"`, `tabindex="0"` |
| Icons over a list | `.content.parted > .grid + .divider + .below`. On a computer, each part scrolls separately. On a phone, the whole page scrolls |
| Bottom edge of a phone | `--low` is the height of the phone’s own bar. The last element in a window adds it to its padding, so its colour reaches the edge |
| List | `.cols > span × 5`, then `button.row[data-item] > span × 5`: icon, name, size, subject, date |
| Message | `.panel > b + span` pairs, `.text`, `.attachment > i.glyph + name + button` |
| Form | `.form > label > (words) + input`. `.panelhead > i.glyph + div > b + p` at its top. `.bar > button` at the bottom, with `default` on the main button. The bar stays visible over a long form |
| Form that fills the window | `.form.tall`, and `label.tall > textarea` for the part that grows. `.grow` in a `.bar` fills the space left |
| Note · choice | `p.note` · `label.choice > input[type=checkbox] + words` |
| Table | `table`. Inside `.form`, it has a frame |
| Library | `table.library` (four cells: icon, `b` + `small`, person, action), `.filefoot`, `.file-action` for a link or for a label with a file input inside |
| Viewer | `.media-view.image` or `.video` or `.audio` or `.text` `> .media-body + .media-actions`. A text is `pre.text` in the body |
| Choice of an icon | `.icon-tools`, `.icon-bank > button.bare[aria-pressed] > i.glyph + span`, `.bar.browse` |
| Splash | `button.flat > span.splash > span.sky > (img.coast + span.wordmark > b + small)`, then `span.connection` |

A `button` without a class looks like a push button. The others use a class such as `bare` (text only), `byline` (a name that opens a profile), `cell`, `row`, `cmd`, `tool`, `sort`, `date`, `others`.

## Controls added in version 1

**Sortable headings.** `<span role="columnheader" aria-sort="ascending"><button class="sort" data-go="sort">Name</button></span>` inside `.cols`. The arrow follows `aria-sort`. A list in its usual order has no `aria-sort` and no arrow, as in the model.

**Lists with fewer or more columns.** Put `c2`, `c3`, `c4` or `c5` on the element that holds `.cols` and the rows. It gives the number of columns after the icon. On a phone, the first column has its own line and the others go under it. `.rest > button` loads the next rows. A removed row has `gone`.

In a conference on a phone, the headings, the ways to view discussions and the filter share one row, `.order`. `.open-filter` opens the filter field in its place (`filtering`), and `select.pick-order` lists every sort order.

**Status.** `<span class="badge" data-state="pending">waiting for approval</span>`. The values are `pending`, `unsent`, `waiting`, `offline`, `online`, `suspended`, `unread` and `urgent`. In a row, put it inside one of the spans, with the text beside it in `<span class="cut">`.

**Tree.** Each level has its own list:

```html
<ul class="tree" role="tree" aria-label="Conferences">
  <li role="treeitem" aria-expanded="true" aria-selected="false" tabindex="-1" data-item="conf:c-1">
    <div class="leaf"><i class="twist"></i><i class="glyph">…</i><span>Harbour</span><b class="tally">3 unread</b></div>
    <ul role="group"><li role="treeitem" …>…</li></ul>
  </li>
</ul>
```

An item with nothing inside has no `aria-expanded`, but still has an empty `.twist`.

**Tabs.** `<div class="tabs" role="tablist"><button class="tab" role="tab" aria-selected="true">…</button></div>`, then the `.form` or the list.

**Radio buttons and groups.** `<fieldset class="choices"><legend>…</legend><label class="choice"><input type="radio" …><span>Words<small>more</small></span></label></fieldset>`.
`fieldset.group` draws a frame around a group of fields. For pairs of a name and a value, use `dl.pairs > dt + dd`.

**A field with an error.** Put `aria-invalid="true"` and `aria-describedby` on the field, and `<span class="wrong" id="…">What happened, what to do.</span>` after it in the label. A hint is a `small` in the label.

**Names in a To field.** `<div class="names"><span class="name"><span>Jo Park</span><button aria-label="Remove Jo Park"></button></span><input name="to" role="combobox" …></div>`.
Suggestions go after the field, inside `.names`: `<ul class="suggest" role="listbox"><li role="option" aria-selected="true"><span>Name</span><small>Harbour Point</small></li></ul>`.

**Progress of a file.** `<div class="transfer"><i class="glyph">…</i><b>photo.jpg</b><small>3.1 of 8 MB</small><progress max="100" value="38"
aria-label="photo.jpg"></progress><button>Stop</button></div>`. A `progress` without a `value` shows a continuous movement. If the upload stops, replace it with a `p.wrong`, and a `label.file-action` under it to choose the file again. A library entry being filled in is `.adding > .transfer + .form`.

**Two panes.** `<div class="split"><div class="pane">…</div><div class="splitter" role="separator" aria-orientation="vertical" aria-valuenow="220" tabindex="0"></div><div
class="pane">…</div></div>`. The code sets `--split`. A phone shows the first pane, or the second one with `data-side="item"`.

**Calendar.** `.span` is the bar at the top, with buttons, an `h2`, and the choice of day, week or month with `aria-pressed`.

- Week: `.week.full > table`, with one row for each hour. Each day is a `th` with the date in a `small`, and today has `aria-current="date"`. An event is `button.bare.event.e0` to `e4` in the cell of its first hour, and the cell’s `rowspan` gives its length. Two events in one cell share the space.
- Day: `.week.day`, with two columns.
- Month: `table.month`, `td` or `td.other` `> button.date + button.bare.event + button.others`. `--week` sets the height of one week when the window is smaller than usual.
- Phone: a week doesn’t fit in 375 px, so the phone shows a list instead, `ol.agenda > li > h3 + button.bare.event`. Day and month still exist.
- Invitations: an event that waits for an answer has `data-state="waiting"`, with the word in its `small`. A declined one has `data-state="no"`.

**Notices.** `.banner > p + button`, at the top of `.content` or in `#notice`. Use `data-kind="calm"` for something that’s only good to know.

**Empty, loading or failed.** `.empty > i.glyph + p + button`, with one action. `.busy[role=status] > i > b`, then a `span` with the text. `.fault[role=alert] > p + button`.

**Chat.** `.chatlog[role=log] > .line > time + button.byline + p + button`. The last button is `bare` and opens the actions for the line. The member’s own lines have `mine`, and unsent ones have `data-state="waiting"`. A selected line has `selected`. Messages from the room itself are `.said`. When new lines arrive while somebody reads older ones, `button.fresh` appears under the chat.

The list of rooms above the chat is inside `.rooms` or `.rooms.grow`. The names in a `.bar > b` are `button.byline`, in bold and without an underline.

**Inside a text.** `.quote`, links and `img.shown`. A person’s picture is `img.portrait`.

**Search terms.** `<mark>` in a row or a note, or the browser’s own highlight, named `found`.

**For screen readers only.** `.sr`. The page announces live messages through `#say`.

## Sizes

- **Buttons and links** are at least 24 px, and 44 px on a phone or with touch on a tablet. The boxes in a Stripes title bar are drawn at 12 px and can be clicked on 20 px, as in the model. The menus have the same commands.
- **Events in a month, on a phone,** are smaller. The date above them opens the day.
- **A name inside a sentence** (`.byline`) doesn’t make its line taller. It can be clicked 5 px above and below.
- **Text** is 13 px, as in the model, and 16 px on a phone. `--read` changes the size of what people read and write.
- **Keyboard focus** is shown with a 2 px outline. A window that has the focus shows its active title bar instead.
- **System settings:** `prefers-reduced-motion` stops every animation. `forced-colors` replaces our backgrounds with outlines and the system’s colours.
