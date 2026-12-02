# Call screen designer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Data / Actions / Screens steps of the call wizard with a visual designer (zones, rows with explicit columns, real previews, layers, phone catalog) and make the app render the new screen model.

**Architecture:** The definition keeps `data_sources[]` and `actions[]`; the designer edits `screens` and derives the data sources and actions owned by blocks before saving. Pure model operations live in dependency-free TypeScript modules with node tests; Lit components render them. The app replaces its row renderer with a zone renderer of the same model.

**Tech Stack:** Integration: Python, voluptuous, pytest. Panel: Lit 3, TypeScript, Vite, SortableJS, `ha-form` / `ha-selector` / `ha-camera-stream`. App: React Native (Expo SDK 58), node:test.

**Spec:** `docs/superpowers/specs/2026-12-02-call-screen-designer-design.md` (same repository). Prototype: https://claude.ai/artifact/CNLDk7yugRQzh3vSkJ1ETG (source: `/home/claude/work/designer-demo/index.html`).

Repositories: integration `/home/claude/home-assistant-call-bridge` (paths below without prefix), app `/home/claude/call-bridge` (paths prefixed `app/`).

## Global Constraints

- Code, comments, file and folder names in English; code as simple as possible; files organised by feature.
- No data migrations, no backward compatibility, no fallback mechanisms: integration, panel and app know only the new format.
- Minimum Home Assistant 2026.2; verify on 2026.2, 2026.8 and 2026.11.
- Zones: `top`, `middle`, `bottom`. Columns per row: 1 to 4. Span: 1 to 3. `valign`: `top` | `center` | `bottom`.
- Background types in this order: `snapshot`, `stream`, `image`; choosing `stream` shows "Live stream is a Pro feature" under the select; capability `backgrounds.stream` stays granted.
- Colours stored as `#rrggbb`; text `size` `s`/`m`/`l`/`xl`; `weight` `400`/`500`/`700`; background `dim` 0-80.
- Native Home Assistant selectors for every field that has one.
- The call type is not saved; `call_types.*` capabilities removed everywhere.
- Panel editor keeps an editor-owned `_draft`: Home Assistant state updates must never reset it.

## Review Focus

- A camera that is offline or has no stream: the designer and the summary show the block with an "unavailable" state, the editor keeps working.
- A row reduced to fewer columns than it holds blocks: refused (option disabled), never blocks lost.
- Deleting the last block of a button-owned action or of a snapshot: the owned action / data source disappears on save, no dangling `action_id` / `source`.
- Landscape customised and later the portrait edited: the custom landscape is independent (not overwritten), "Back to automatic" drops it.
- Home Assistant state updates every 300 ms while the designer is open: selection, drag and properties keep their state.

---

## Phase 1: Integration

### Task 1: Screens model and validation

**Files:**
- Create: `custom_components/call_bridge/screens.py`
- Modify: `custom_components/call_bridge/validation.py` (call the screens schema in `async_validate_definition`)
- Modify: `schema/call-definition.schema.json` (`screen`, `layout`, `row`, `cell`, element style fields; remove `type` of the definition)
- Test: `tests/test_screens.py`

**Interfaces:**
- Produces: `SCREENS_SCHEMA: vol.Schema` (keys `ringing`, `active`; each `{portrait: LAYOUT, landscape: LAYOUT | None}`; `LAYOUT = {background: BACKGROUND | None, zones: {top|middle|bottom: [ROW]}}`; `ROW = {valign, columns: [None | ELEMENT]}` with 1-4 columns); `iter_elements(screens: dict) -> Iterator[dict]` yielding every element of every zone, both layouts, both screens, and every background (tagged `"background": True`).

- [ ] **Step 1: Write the failing tests** — `test_valid_screens_pass`, `test_five_columns_refused`, `test_unknown_zone_refused`, `test_span_out_of_range_refused`, `test_iter_elements_covers_layouts_and_backgrounds` (a definition with a custom landscape and backgrounds yields all elements once; `None` cells skipped).
- [ ] **Step 2: Run** `pytest tests/test_screens.py -v` — FAIL (module missing).
- [ ] **Step 3: Implement** `screens.py` with voluptuous; elements validated by `type` with their style fields (spec table); wire into `async_validate_definition` so `definitions/save` answers `invalid_definition` with the voluptuous message.
- [ ] **Step 4: Run** `pytest -q` — all pass; update `tests/conftest.py` `DOORBELL` to the new screens format (rows in `middle`).
- [ ] **Step 5: Commit** `Screens model: zones, rows with columns, validation`.

### Task 2: Remove call types, follow the new paths

**Files:**
- Modify: `custom_components/call_bridge/models.py` (drop `type` from `CallDefinition`), `api/websocket_app.py` (`_app_definition` without `type`), `streams.py` (`cameras_for` via `iter_elements`)
- Modify: `app/functions/src/config.ts` (drop `call_types.*` from `PLANS.free`), `app/src/capabilities.ts`, `app/src/sync/config.ts` (`isDefinitionAllowed` without type)
- Test: `tests/test_streams.py`, `app/functions/test/license.test.ts` (capabilities assertion unchanged)

**Interfaces:**
- Consumes: `iter_elements` (Task 1).
- Produces: `cameras_for(definition, overrides) -> set[str]` unchanged signature.

- [ ] **Step 1: Update `tests/test_streams.py`** to the new format: cameras from a stream element in `top`, a stream background in a custom landscape, the preview entity; override replaces element/background cameras.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement** the changes listed in Files.
- [ ] **Step 4: Run** `pytest -q`, `cd app/functions && npm test`, `cd app && npx tsc --noEmit -p . && npm test` — pass.
- [ ] **Step 5: Commit** both repositories: `Remove call types; streams from the zone model`.

### Task 3: Reported phone hardware and designer favourites

**Files:**
- Modify: `custom_components/call_bridge/models.py` (`Device.hardware: dict | None`), `api/websocket_app.py` (`register_device` optional `hardware`), `api/websocket_admin.py` (`devices/list` returns it; `designer/favorites/get`, `designer/favorites/save`), `store.py` (`favorites: list[str]`)
- Modify: `docs/app-protocol.md`
- Test: `tests/test_designer_support.py`

**Interfaces:**
- Produces: `hardware = {manufacturer: str, model: str, screen: {width_dp: int, height_dp: int, density: float, insets: {top, bottom, left, right: int}}}` (all strings ≤ 64 chars, numbers 0-10000); WS `call_bridge/designer/favorites/get` → `list[str]`, `call_bridge/designer/favorites/save {favorites: list[str] (≤ 50 ids, ≤ 64 chars)}` → `list[str]`, admin only.

- [ ] **Step 1: Write the failing tests** — `test_register_with_hardware_listed` (devices/list shows it), `test_favorites_saved` (save, get, survives reload of the store), `test_favorites_admin_only`.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `pytest -q`; ruff check and format.
- [ ] **Step 5: Commit** `Phone hardware reported at registration; designer favourites`.

## Phase 2: Panel

### Task 4: Designer model operations

**Files:**
- Create: `frontend/src/designer/model.ts`
- Modify: `frontend/src/types.ts` (types `Screens`, `ScreenLayouts`, `Layout`, `Zone`, `Row`, `Cell`, element style fields; remove `Screen.rows`, `CallType` from definitions)
- Modify: `frontend/package.json` (script `test`: `node --test --experimental-strip-types --no-warnings "test/**/*.test.ts"`)
- Test: `frontend/test/model.test.ts`

**Interfaces:**
- Produces (pure, return new objects): `insertRow(layout, zone, index, cells)`, `moveRow(layout, rowId, zone, index)`, `insertColumn(layout, rowId, index, element)`, `fillColumn(layout, rowId, col, element)`, `removeBlock(layout, blockId)` (list semantics: column removed, empty row removed), `clearBlock(layout, blockId)` (column becomes `null`), `setColumns(layout, rowId, n)` (throws if `n` < blocks), `swapBlocks`, `customLandscape(screen)` (deep copy with new ids), `findBlock`, `findRow`. Rows and blocks carry an `id` (panel only; stripped by `toSaved(definition)`).

- [ ] **Step 1: Write the failing tests** for each operation, including: moving a block within its own row adjusts the index; moving the only block of a row into a new row of the same zone keeps the order; `setColumns` below the block count throws; `insertColumn` on a full row throws.
- [ ] **Step 2: Run** `cd frontend && npm test` — FAIL.
- [ ] **Step 3: Implement** `model.ts` (no imports except `import type`).
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `Designer model operations`.

### Task 5: Data sources and actions owned by blocks

**Files:**
- Create: `frontend/src/designer/ownership.ts`
- Test: `frontend/test/ownership.test.ts`

**Interfaces:**
- Produces: `syncOwned(definition: CallDefinition): CallDefinition` — for each text in template mode / TTS → `template` source `src_<blockId>`; snapshot element or background → `snapshot` source `src_<blockId>`; entity list with a state filter → `active_entities` source; button → action `act_<blockId>` (fields from the block's `action`), `visible_in` = screens where the button appears; elements get `source` / `action_id`; sources and actions no block references are dropped.

- [ ] **Step 1: Write the failing tests** — button on both screens → one action with `visible_in` `["ringing","active"]`; deleting the button drops its action; snapshot background creates a snapshot source; text switched to fixed text drops its source.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `Data sources and actions owned by blocks`.

### Task 6: Phone catalog and selector entries

**Files:**
- Create: `frontend/src/designer/devices/catalog.json` (Galaxy A56, Galaxy S25, Pixel 9, compact Android 5", iPhone 16, iPhone SE; fields from the spec: `id, name, manufacturer, platform, form, year, model_ids[], screen {width_dp, height_dp, density, width_px, height_px, inches, corner_radius}, areas {cutout {kind, x, y, width, height}, status_bar, navigation {kind, height}, safe {portrait {top,bottom,left,right}, landscape {...}}}, frame {image, screen {x, y, width, height}}`)
- Create: `frontend/public/devices/frame-android.svg`, `frontend/public/devices/frame-iphone.svg` (served next to the panel bundle)
- Create: `frontend/src/designer/devices/devices.ts`
- Test: `frontend/test/devices.test.ts`

**Interfaces:**
- Produces: `type PhoneModel` (the JSON entry), `matchModel(catalog, hardware): PhoneModel | null` (case-insensitive on `model_ids`), `modelFromHardware(hardware): PhoneModel` (plain frame from reported metrics), `selectorEntries(catalog, devices, favorites): {registered: {label, model}[], favorites: PhoneModel[]}`, `searchModels(catalog, {text, manufacturer, platform, form, minInches, maxInches}): PhoneModel[]`.

- [ ] **Step 1: Write the failing tests** — `SM-A566B` matches Galaxy A56; an unknown model gives a model from its metrics; favourites already listed as registered are not repeated; search filters combine.
- [ ] **Step 2-4:** Run FAIL, implement, run PASS.
- [ ] **Step 5: Commit** `Phone catalog and selector`.

### Task 7: Phone component with real previews

**Files:**
- Create: `frontend/src/designer/phone.ts` (`<cb-phone>`), `frontend/src/designer/blocks.ts` (rendering of each element type and of the background)

**Interfaces:**
- Consumes: `PhoneModel` (Task 6), layout types (Task 4).
- Produces: `<cb-phone .hass .model .layout .portraitLayout .screen .orientation .editable .selected .callName>`; fires `cb-select` `{kind, id}`; exposes drop containers with `data-zone`, `data-row`, `data-col` for Task 8. Live stream: `ha-camera-stream` with the entity state; snapshot: camera `entity_picture`; image: image entity picture or URL; entity: `hass.states`; template: `render_template` subscription with empty variables, the template text on error; unavailable camera: dark block with "Camera unavailable". Size: fit the free height of the parent measured as in the prototype (`renderPhoneIn`).

- [ ] **Step 1:** Build and render a fixture layout in the HA 2026.8 test instance (`/home/claude/work/venv2608`, config `haconfig2608`) with a demo camera (`camera` demo platform) — screenshot portrait, automatic landscape, iPhone SE.
- [ ] **Step 2:** Verify: background letterboxed over its blurred copy, zones placed (top under the name, bottom above the controls), no scroll in the column, unavailable camera shown.
- [ ] **Step 3: Commit** `Designer phone with real previews`.

### Task 8: Designer: blocks, properties, layers, drag and drop, undo

**Files:**
- Create: `frontend/src/designer/designer.ts` (`<cb-designer>`), `frontend/src/designer/properties.ts` (forms per block, row, zone, background), `frontend/src/designer/layers.ts`, `frontend/src/designer/dnd.ts` (SortableJS wiring)
- Modify: `frontend/package.json` (dependency `sortablejs`, devDependency `@types/sortablejs`)

**Interfaces:**
- Consumes: Tasks 4, 6, 7.
- Produces: `<cb-designer .hass .definition .devices .favorites>` firing `cb-change` `{screens}`; undo/redo stack inside the component.

Behaviour (from the prototype, all verified there): palette of 12 blocks (click adds to the selected zone, else middle); drop targets in the phone (between rows → new row, empty column → fill) and in the layers (placeholder clone at 50 % opacity; inside a row → new column, never a replacement; between rows / empty zone → new row; empty column → fill; full row → no placeholder); row properties: zone, columns (options below the block count disabled), valign, move, duplicate, delete; zone properties: add an empty row of 1-4 columns; block properties via `ha-form` selectors: `entity` (domain `camera` for stream / snapshot, `image` for image), `template`, `icon`, `action` (button sequence), `color_rgb` (stored `#rrggbb`), `number`, `select`, `boolean`; background select order and Pro note as in Global Constraints; "Customize landscape" / "Back to automatic"; each column scrolls on its own.

- [ ] **Step 1:** Implement; build (`npm run build`).
- [ ] **Step 2:** Port the prototype checks (`/home/claude/work/designer_check2.py`, `designer_check4.py`) to the panel on HA 2026.8 with `sensor.busy` updated every 300 ms; all steps pass, no page errors.
- [ ] **Step 3: Commit** `Designer: blocks, properties, layers, drag and drop`.

### Task 9: Phone selector and models dialog

**Files:**
- Create: `frontend/src/designer/phone-picker.ts` (`<cb-phone-picker>` select + "Others…" dialog with search, filters and star)

**Interfaces:**
- Consumes: `selectorEntries`, `searchModels` (Task 6); WS favourites (Task 3).
- Produces: `cb-model-change` `{model}`; favourites saved through `call_bridge/designer/favorites/save`.

- [ ] **Step 1:** Implement with `ha-dialog`, `ha-textfield`/selectors.
- [ ] **Step 2:** Verify on HA 2026.8: a registered device with `hardware.model` `SM-A566B` appears as "<name> · Galaxy A56"; starring iPhone SE puts it in the list after reload.
- [ ] **Step 3: Commit** `Phone selector with favourites`.

### Task 10: Wizard and summary

**Files:**
- Modify: `frontend/src/editor/call-editor.ts` (steps: Type (new calls only), Call, Activation, Recipients & ring, Design, Summary; steps bar with Back / "Next: <step>" visible in every step, designer full width)
- Modify: `frontend/src/presets.ts` (presets give starting designs only), `frontend/src/editor/validation.ts` (Design step problems from the blocks)
- Create: `frontend/src/editor/sections/type-section.ts`, `frontend/src/editor/sections/summary-section.ts` (rewrite: data left with "Edit" / "Fix", preview right with `<cb-phone>` read-only and selectors ringing/active, portrait/landscape, phone)
- Delete: `frontend/src/editor/sections/data-section.ts`, `actions-section.ts`, `screens-section.ts`

**Interfaces:**
- Consumes: `<cb-designer>`, `<cb-phone>`, `<cb-phone-picker>`, `syncOwned` (applied on save).

- [ ] **Step 1:** Implement.
- [ ] **Step 2:** Port `/home/claude/work/wizard_check.py` to the new steps on HA 2026.2, 2026.8 and 2026.11: create a doorbell call, a problem blocks saving and "Fix" opens Design, the saved definition passes `definitions/save` and a trigger starts the call.
- [ ] **Step 3:** Bump to 0.6.0 (`manifest.json`, `frontend/package.json`, schema), README (wizard, designer, phone catalog), commit and push `Call screen designer (0.6.0)`.

## Phase 3: App

### Task 11: Zone renderer and styles

**Files:**
- Modify: `app/src/types.ts` (new screen model, style fields; remove `type`), `app/src/render/ScreenRenderer.tsx` → zones, `app/src/render/elements/*.tsx` (style fields), `app/src/screens/CallScreen.tsx` (zones in portrait; custom landscape or automatic side column)
- Create: `app/src/render/layout.ts` (pure: `layoutFor(screen, orientation): {layout, automatic}`, `zoneRows(layout, zone)`)
- Test: `app/test/layout.test.ts`

- [ ] **Step 1: Write the failing tests** — landscape without custom layout returns the portrait one with `automatic: true`; custom landscape returned as is; `null` cells kept as empty space.
- [ ] **Step 2-4:** Run FAIL, implement, run PASS; `npx tsc --noEmit -p .`.
- [ ] **Step 5: Commit** `App: zone renderer and styles`.

### Task 12: Hardware reported at registration

**Files:**
- Modify: `app/modules/call-bridge-native/android/src/main/java/it/studiobts/callbridge/calls/CallBridgeNativeModule.kt` (`deviceModel(): {manufacturer, model}` from `Build`), `app/modules/call-bridge-native/src/index.ts`, `app/src/device/registration.ts` (send `hardware` with `Dimensions` dp, `PixelRatio`, safe area insets)

- [ ] **Step 1:** Implement; typecheck.
- [ ] **Step 2:** Push; the Android build succeeds; after installing, `devices/list` shows the A56 hardware (`SM-A566B`).
- [ ] **Step 3: Commit** `App reports its hardware`.

## Phase 4: Verification and docs

### Task 13: End to end

- [ ] **Step 1:** HA 2026.2 / 2026.8 / 2026.11: full wizard check, designer checks, summary preview with a demo camera stream.
- [ ] **Step 2:** Phone (owner): a call designed in the panel looks the same on the A56 in portrait and landscape.
- [ ] **Step 3:** Docs: `docs/app-protocol.md` (screens, hardware), `schema/call-definition.schema.json`, `app/docs/camera-streams.md` unchanged.
