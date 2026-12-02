# Call screen designer

Status: draft for approval, 2026-12-02 (revised with the owner's answers). Prototype validated with the owner:
https://claude.ai/artifact/CNLDk7yugRQzh3vSkJ1ETG

## Intent

Creating a call must be easy, the graphics above all. Today the screens are
built in a form (step 6) out of rows of elements whose texts and buttons point
to data sources (step 4) and actions (step 5) defined elsewhere. The designer
replaces this with a visual editor in the style of Elementor, much more limited
and specific to call screens: blocks are dragged into a realistic phone and
configured in place, data and actions included.

Success: a user creates a doorbell call with a camera background, a title and
two buttons without reading documentation, and what the designer shows is what
the phone shows.

## Goals

- A designer inside the call wizard, with the wizard steps always visible.
- Blocks dragged into a phone chosen from an internal catalog of models.
- Three zones per screen (top, middle, bottom) holding rows of 1 to 4 columns.
- Two layouts per screen: portrait (required) and landscape (optional; when
  missing it is generated from portrait).
- Contents, actions and minimal style (alignment, colours, sizes, icons)
  configured in the properties of each block, with Home Assistant's native
  fields wherever one exists.
- Real previews: live streams, snapshots and entity states from Home Assistant,
  in the designer and in the summary.
- A layers panel with drag and drop sorting.
- A summary with the data of the call and a preview with the same selectors as
  the designer (ringing / active call, portrait / landscape, phone model).

## Non-goals

- Free positioning (coordinates). Rejected: breaks on other screen sizes and
  in landscape.
- Row height shares. Removed on request.
- Arbitrary CSS, fonts, animations, custom widgets.
- Designing the notification or the lock screen.

## Anti-goals

- A preview that differs from the phone.
- Fields that imitate Home Assistant's own (entities, templates, actions,
  icons): native ones only.
- Losing work: every change can be undone.

## Constraints

- Code, comments and file names in English; code as simple as possible; no
  fallback mechanisms (a Home Assistant change gets a specific fix).
- Active development, not production: no data migrations and no backward
  compatibility. Only the code the new behaviour needs; integration and app
  are always updated together. The owner clears his development instance by
  hand.
- Minimum Home Assistant 2026.2; tested on 2026.2, 2026.8 and 2026.11.
- Panel: Lit + TypeScript, `ha-form` / `ha-selector`, editor-owned draft
  (`_draft`) so state updates never reset the editor.
- The app renders exactly the saved definition (React Native, Android first).

## Approaches considered

1. **Rows and columns in three zones** (chosen). The current model plus zones;
   adapts to any phone and to landscape; the preview is faithful because the
   app uses the same model.
2. **Free positioning.** Maximum freedom, but overlapping and clipping on other
   proportions and in landscape; anchoring rules would bring back the
   complexity the designer removes.
3. **Flexible spacers / per-row alignment for vertical placement.** Spacers are
   unpredictable; per-row alignment is ambiguous between neighbouring rows and
   ends up grouping rows anyway, that is zones.

The prototype validated 1, with zones, explicit column counts, empty columns
as drop targets and a layers panel.

## Decisions taken with the owner

- Zones top / middle / bottom: top under the call name, bottom above the answer
  buttons, middle centred in the free space (scrolls if it does not fit).
- A row has an explicit number of columns (1 to 4); empty columns are drop
  targets. Fewer columns than blocks: not allowed (move or delete first).
- Landscape: optional custom layout; automatic otherwise: background full
  screen, the three zones of the portrait layout in a side column next to the
  answer buttons. "Customize landscape" copies the portrait layout; "Back to
  automatic" removes the custom one.
- Wizard: Type, Call, Activation, Recipients & ring, Design, Summary. The Data
  and Actions steps disappear: data sources and actions are created by the
  blocks that use them. In the designer the steps stay visible with
  "Next: Summary".
- The type only picks a ready starting design (doorbell, intrusion, custom,
  ...): nothing else. The Type step appears only when creating a call. The
  type is not saved and the `call_types.*` capabilities go (no plan limit by
  type); the other plan limits stay (number of calls, actions per call, live
  stream background).
- Layers panel as its own column right of the properties; drag and drop there
  too, with a translucent placeholder where the item lands: inside a row a new
  column (never a replacement), in a zone or between rows a new row created
  automatically, on an empty column it fills it.
- Every column scrolls on its own; the page does not scroll; the phone is sized
  to the free space of its column (measured).
- Background type order: Snapshot, Live stream, Image. Choosing Live stream
  shows under the select that it is a Pro feature (the capability
  `backgrounds.stream` stays granted for now).
- Live streams show the real stream in the designer and in the summary.
- Native Home Assistant fields wherever possible (entity, template, action,
  icon, number, select, boolean, colour).
- Summary: data on the left, each section with "Edit"; problems to fix with
  "Fix"; preview on the right with the three selectors.

## Data model

Screens of a definition (replaces `screens.<name>.rows` and
`screens.<name>.background`):

```yaml
screens:
  ringing:
    portrait:
      background: { type: snapshot | stream | image, ... , dim: 25 }   # optional
      zones:
        top:    [row, ...]
        middle: [row, ...]
        bottom: [row, ...]
    landscape: null | { background, zones }    # null: automatic
  active: { portrait: ..., landscape: ... }

row:
  valign: top | center | bottom          # blocks aligned inside the row
  columns: [cell, cell, ...]             # 1 to 4
cell:
  null                                   # empty column
  | element + span (1-3, width share)
```

Elements keep their current types and fields, plus style fields:

| Element | New fields |
| --- | --- |
| text | `align`, `size` (s/m/l/xl), `weight` (400/500/700), `color` |
| button | `icon`, `color`, `text_color` (the action stays in `actions[]`, referenced by `action_id`) |
| stream, snapshot, image | `fit` (contain/cover, stream only), `radius` |
| countdown | `align`, `size`, `color` |
| divider | `color`, `opacity`, `thickness` |
| spacer | `size` (dp) |
| entity | `show_icon` |
| background | `dim` (0-80 %) |

Colours are stored as `#rrggbb` (the panel converts the `color_rgb` selector
value).

Data sources and actions stay in `data_sources[]` and `actions[]`, so the
integration logic (collection at call start, action execution, code requests)
does not change. The designer owns them:

- a text in template mode, a TTS, a snapshot (element or background) and an
  entity list filtered by state create and update their data source
  (`template`, `snapshot`, `active_entities`), with ids derived from the block;
- a button creates and edits its action (kind `script` with the native action
  editor, `acknowledge`, `hangup`, `tel`, `url`; `requires_code`,
  `close_call_after`); `visible_in` is derived from the screens where the
  button is;
- deleting the block deletes what it owns; data sources and actions no block
  uses are removed on save.

No migration and no compatibility: the store, the panel and the app know only
the new format; existing development data is cleared by hand.

## Integration

- Schema (`schema/call-definition.schema.json`) and validation of the new
  structure (zones, column count 1-4, spans) replace the old ones.
- `streams.py` (cameras started with the call) and the app definition sent to
  phones follow the new paths (backgrounds and stream elements in every zone of
  both layouts).
- Capabilities: `call_types.*` removed from the registry (integration, app and
  relay plans) together with the `type` field of definitions;
  `backgrounds.stream` stays granted for now.
- Devices: the app reports, when it registers, its manufacturer and model and
  its real screen metrics (window size in dp, density, system bar insets);
  the integration stores them with the device and gives them to the panel.
- Designer favourites (phone models) saved in the integration, for the whole
  installation.

## Panel

- Wizard reorganised as above; the Type step appears only when creating a
  call and only fills the starting design.
- Designer: four columns (blocks, phone, properties, layers) under the steps
  bar; undo / redo.
- Phone catalog: a JSON file shipped with the panel, one entry per model with
  all the data a faithful preview may need, even if not all used at first, so
  that new models are added by adding entries:
  - identity: id, name, manufacturer, platform (android / ios), form (phone /
    tablet), release year, model identifiers reported by the phone (e.g.
    Android `MODEL` values such as `SM-A566B`) used for matching;
  - screen: size in dp (portrait), density, resolution in px, diagonal in
    inches, corner radius;
  - covered areas: cut-out (none / hole / notch / island, with position and
    size), status bar height, navigation bar (gesture / buttons, height),
    safe areas in portrait and landscape;
  - frame: image to draw around the screen (path of an SVG/PNG shipped with
    the panel) and the position of the screen inside it.
- Phone selector: the list shows the models of the registered phones (matched
  through the reported model identifiers, labelled with the phone's name, e.g.
  "Paolo · Galaxy A56"), then the favourites, then "Others…". A registered
  phone whose model is not in the catalog is drawn from the metrics it
  reported, with a plain frame. "Others…" opens a dialog with search and
  filters (manufacturer, platform, form, screen size); each model can be
  starred to become a favourite and appear in the first list.
- Drag and drop with SortableJS, bundled in the panel (the builder's call,
  as the best fit): nested lists, placeholder, touch support; the same library
  for the phone and the layers panel.
- Properties with `ha-form` / `ha-selector`: `entity` (domain `camera` for
  streams and snapshots, `image` for images, any for entities), `template`,
  `action` (button sequences), `icon`, `number`, `select`, `boolean`,
  `color_rgb`.
- Real previews: `ha-camera-stream` for live streams (block and background),
  the camera picture for snapshots, `hass.states` for entities, templates
  rendered with `render_template` (call variables unknown at design time: the
  template is shown when it cannot render).
- Validation per step as today; the Design step blocks "Next" while a block is
  incomplete (marked in the phone and in the layers); the summary lists the
  problems with "Fix".
- Summary: data on the left (call, activation, recipients, design, actions,
  data read at call start; the type is not saved, so not shown), preview on
  the right with real streams.

## App

- Renderer for zones, rows with explicit columns (empty columns are empty
  space), spans, row alignment and the new style fields.
- Landscape: custom layout if present, otherwise the automatic one (background
  full screen, zones in a side column, controls at the side).
- The rotation setting and the background behaviour stay as they are.

## Left to the builder

- Component split inside the panel and the app, file names (by feature).
- Exact dp values of spacing, the phone catalog figures (from the prototype),
  the order of block properties.
- Ids of the data sources and actions owned by blocks.
- Location of the catalog JSON and of the frame images in the panel sources;
  the first set of models (at least those of the prototype) and their figures.
- How the designer marks incomplete blocks (prototype: none; the summary lists
  them).

## Phases

1. Integration: model, validation, schema, `streams.py`, tests.
2. Panel: wizard reorganisation and designer (phone, zones, properties with
   native fields, layers, drag and drop, real previews), summary.
3. App: renderer of the new model, landscape layouts, styles; model and screen
   metrics reported at registration.
4. Verification on Home Assistant 2026.2 / 2026.8 / 2026.11 and on the phone;
   docs (README, protocol, schema).
