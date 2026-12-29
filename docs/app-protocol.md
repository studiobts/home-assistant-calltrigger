# App protocol (version 1)

Contract between the integration and the mobile app. The app talks to Home
Assistant over its standard WebSocket API, authenticated with the token it
received at pairing. All commands below are prefixed with `calltrigger/`.

## Compatibility

The app and the integration are updated independently, so any app version
may talk to any integration version. The integration keeps accepting the
commands and fields sent by every released app version and keeps answering
in a form they understand; new fields are optional. The protocol version
changes only for an incompatible change.

## Pairing

Pairing is the only way in: the app scans the QR code of the panel (Devices,
"Pair a new phone"), or opens its link on the phone itself. The admin
chooses the Home Assistant user the phone acts as (no default: the choice is
always explicit); the
QR is the link `calltrigger://pair?url=<address>&code=<code>`, with a random
code valid 10 minutes and usable once. The address is the external one, or
the local one when the admin chooses it (phones that reach Home Assistant
only at home or through a VPN). The app exchanges the code:

`POST /api/calltrigger/pair` (no authentication) `{"code", "name"}` →
`{"access_token"}`, a long-lived access token of that user named
"CallTrigger: <name> (<date>)", revocable in the user's profile. A wrong or
expired code answers 401 and counts as a failed login (IP ban, if enabled).
The admin command `calltrigger/pairing/create` `{user_id, internal?}`
returns `{url, code, link, expires_at}`; it fails with `no_external_url` when Home
Assistant has no external address (or Home Assistant Cloud), and with
`no_internal_url` when `internal` is set and there is no local address.
The panel follows the outcome with the admin command
`calltrigger/pairing/subscribe`: an event `{completed: {<code>: <device_id>}}`
at once and every time a phone registers with the token of a new pairing. A
code exchanged by a phone that has not registered yet is not in it.

The integration keeps the ids of the tokens it created. Every app command
(`get_home`, `register_device` and the device commands) is refused with
`not_paired` on a connection made with any other token (an OAuth login, a
long-lived token created in the profile). A token serves one device: the
device is bound to it at registration and its commands only work with it. A
token no device has registered with 10 minutes after its creation is deleted
(checked every 5 minutes), and so is every pairing token when the integration
is removed. A device whose token or user no longer exists (deleted in Home
Assistant) receives no pushes.

Then, with the token:

1. The app gets a `relay_token` and its plan from the relay (`POST /register`).
2. The app asks `get_home` and reserves a place for the phone in that home at
   the relay (`POST /slots/reserve`, see the app's `docs/free-plan.md`): when
   the home is full it does not register.
3. The app generates a random `device_id` (16-64 chars, `[A-Za-z0-9_-]`) and
   a 32-byte AES key, both kept in secure storage.
4. The app sends `register_device`. It sends it again at every start, to
   refresh the relay token and the plan. Only the first registration of a
   device changes the configuration (`config_version`, triggers reloaded,
   `config_updated` to every device); registering a known device again only
   updates it.

| Command | Fields | Result |
|---|---|---|
| `get_home` | | `home_id` (Home Assistant instance id), `home_name` |
| `register_device` | `device_id`, `name`, `platform` (`android`/`ios`), `app_version`, `relay_token?`, `encryption_key` (base64), `plan` (`free`, `trial`, `pro`), `hardware?` | `protocol_version`, `config_version` |

The plan is decided by the app and the relay; the integration only shows it
in the panel. Deleting a device in the panel frees its place at the relay
(`POST /slots/release`).

`hardware` (since 0.6.0) describes the phone for the designer preview of the
panel: `manufacturer`, `model` (Android `Build.MODEL`, matched against the
phone catalog of the panel) and `screen` with `width_dp`, `height_dp` (portrait,
whole screen), `density` and the system bar `insets` (`top`, `bottom`, `left`,
`right`, dp).

Without `relay_token` (no push service, relay unreachable) the device works
but is never pushed: the panel shows it as "no push".

A device belongs to the user and the token that registered it. Revoking or
deleting a device in the panel deletes its token, which closes its
connections: the phone has to be paired again. A revoked device is refused
even after a new pairing, until an admin deletes it from the panel.

## Configuration

| Command | Fields | Result |
|---|---|---|
| `get_config` | `device_id` | `protocol_version`, `config_version`, `home_name` (the Home Assistant location name, since 0.6.0), `device` (`id`, `name`, `plan`), `definitions[]`, `settings` (since 0.5.0: `stream.hls_buffer_ms`, `stream.hls_live_offset_ms`, null for the player default; `stream.webrtc_port` `{enabled, host, port}`) |

Definitions are reduced to what the app renders: triggers, conditions,
targets and the scripts of the actions are never sent. Screens (since 0.6.0) are
`screens.{ringing,active}`, each with `pages` (one or more, in left-to-right
order, the phone swipes between them) and `main`, the id of the page the call
opens on. A page has an `id`, a `portrait` layout and a `landscape` one
(`null`: the app arranges the portrait layout next to the controls). A layout
has an optional `background` (`snapshot`, `stream` or `image`, with `dim`
0-80 %) and three zones, `top`, `middle` and `bottom`, each a list of rows;
a row has `valign` and 1-4 `columns`, each `null` (empty space) or an element
with an optional `span` (1-3). Element fields and styles:
`schema/call-definition.schema.json`. A button element carries its look
(`icon`, `color`, `text_color`) and the id of its action (`action_id`). Actions expose `requires_code`
when the app must ask for a code (e.g. alarm PIN). Action kinds: `perform`,
`script`, `acknowledge`, `hangup` (run by Home Assistant through `run_action`), `tel`
and `url` (handled by the app).

`options.audio_output` (optional) is where an answered call plays (speech,
camera audio) when no headset is connected: `speaker` or `earpiece`. Missing,
or not known to the app: the loudspeaker. The user can choose another output
for each call on the phone.

`options.single_screen` (optional) is a call with one screen: the app shows
`screens.ringing` with Decline and Confirm, and opens nothing after a
confirmation. `screens.active` is then the same screen, sent only for the app
versions released before the option (0.3.0 and earlier): they ignore it, show
Answer, and then the active screen, which they need. See "Calls with a single
screen" below.

## Push messages

Pushes arrive through FCM (Android only: iOS is not implemented yet) with
`kind` and an encrypted `payload`:

```
payload = base64( nonce[12] || AES-256-GCM(key, json, aad) )
aad     = "calltrigger:v1:<kind>"
```

| Kind | Payload |
|---|---|
| `incoming_call` | `call_id`, `definition_id`, `config_version`, `priority`, `texts?` (rendered templates, when small), `escalation?` (`true` when the call reaches the escalation targets: Free phones do not ring), `trace?` (`true` with latency tracing: the phone reports its timing, see below) |
| `call_cancelled` | `call_id`, `state` (`answered` elsewhere, `missed`, `declined`, `cancelled`, `ended`), `answered_by_name` (with `answered`: who answered, shown by the phone), `broadcast?` (`true` when answered on a call that keeps ringing on the other phones: Pro phones keep ringing, Free phones stop) |
| `config_updated` | `config_version` |

## Calls

| Command | Fields | Result |
|---|---|---|
| `get_call` | `device_id`, `call_id` | call + `definition` |
| `subscribe_call` | `device_id`, `call_id` | events with the call on every change |
| `answer` | `device_id`, `call_id` | call (the first phone answering takes it; a call already answered elsewhere comes back unchanged, with `answered_by_name`) |
| `decline` | `device_id`, `call_id` | call |
| `hangup` | `device_id`, `call_id` | call |
| `run_action` | `device_id`, `call_id`, `action_id`, `code?` | call |
| `time` | `device_id` | `{now}`: Home Assistant clock (ms since the epoch) |
| `report_timing` | `device_id`, `call_id`, `report` | nothing |

A call contains `id`, `definition_id`, `state`, `started_at`, `ended_at`,
`device_ids`, `answered_by`, `answered_by_name` (Home Assistant user owning the
answering phone, or the phone name), `variables`, `overrides` and `data` (results of
the data sources; snapshots as `{"url": "/api/calltrigger/image/..."}`,
fetched with the user's bearer token). Snapshots are taken after the push:
a snapshot not ready yet has no key in `data`, and arrives with a
`subscribe_call` event (`null` if it failed).

### Calls with a single screen

The commands and the states are the same; every phone gives its feedback once,
kept in the history and fired as `calltrigger_call_feedback`:

- `answer` confirms. The phone still shows the call until it sends `hangup`:
  an app that closes its screen at the confirmation sends both.
- `decline` declines, also after another phone confirmed.
- `hangup` ends the call, which the first confirmation stopped on the other
  phones. With `ring.broadcast` it only means that this phone left: the call
  ends when every phone replied and none still shows it, or at the ring
  timeout. The first confirmation stops the escalation in any case.
- A `hangup` button, or one that closes the call, ends it for every phone.

Error codes: `not_paired` (the connection does not use a pairing token),
`unauthorized` (unknown, foreign or revoked device),
`call_error` (call not found, wrong state, unknown or app-side action),
`action_failed` (the script could not be started or was not permitted).
`run_action` answers once the script has started, not when it ends.

Streams use the standard Home Assistant camera APIs (WebRTC, HLS) and live
entity states use `subscribe_entities`.

## Latency tracing

When an `incoming_call` push has `trace: true`, the phone records, on its
monotonic clock (ms, `SystemClock.elapsedRealtime`), when the call reached
each step: `received` (push arrived), `notified` (ringing), `opened` (the
notification opened the app), `screen` (call screen shown), `loaded`
(`get_call` answered). It then calls `time`, noting its clock before
(`sent`) and after (`received`) the answer, and sends `report_timing` with:

```
report = {
  marks:  { received, notified?, opened?, screen?, loaded? },
  sync:   { sent, received, server_time },        // server_time = time.now
  fcm?:   { priority, original_priority, sent_time },
  device?: { idle, interactive, power_save, standby_bucket,
             full_screen_intent, network, waiting }
}
```

Home Assistant maps each mark to its clock as
`server_time + mark - (sent + received) / 2`, with an error of at most
`(received - sent) / 2`. Only the first report of each phone counts; calls
without tracing ignore reports. A phone that does not show the call keeps
its report and sends it the next time the app connects to that home.
