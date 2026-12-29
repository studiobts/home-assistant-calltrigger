# CallTrigger for Home Assistant

<p align="center">
  <img src="https://github.com/studiobts/home-assistant-calltrigger/blob/main/docs/images/featured.jpg?raw=true" width="100%">
</p>

Turns Home Assistant events into **phone calls** on the CallTrigger mobile app:
full-screen ringing, a configurable screen (stream, snapshot, texts, entity
states) and quick actions (open the door, disarm the alarm, ...).

The integration is hardware agnostic: it uses the entities, cameras and
services already available in Home Assistant.

## Get the app

The CallTrigger app is **available on Google Play** for Android phones and
tablets. Install it on every phone that should ring.

<p align="center">
  <a href="https://play.google.com/store/apps/details?id=it.studiobts.calltrigger">
    <img src="https://github.com/studiobts/home-assistant-calltrigger/blob/main/docs/images/google-play-badge.svg?raw=true" alt="Get it on Google Play" width="260">
  </a>
</p>

> **Have an iPhone?** The iOS version isn't here yet.
> **[Sign up on calltrigger.app](https://www.calltrigger.app/contact?reason=ios&utm_source=github&utm_medium=referral&utm_campaign=ios_waitlist&utm_content=readme)**
> and you'll be the first to know when it launches.

The app is free to use, with optional [Pro features](#free-and-pro).

The official guide and all other information are on
**[calltrigger.app](https://www.calltrigger.app/?utm_source=github&utm_medium=referral&utm_campaign=readme&utm_content=website)**.

## Installation

Requires Home Assistant 2026.3 or later.

1. Add this repository to Home Assistant:
   - **Home Assistant 2026.11 or later**: Settings → Marketplace →
     **Add from link**, and paste
     `https://github.com/studiobts/home-assistant-calltrigger`.
   - **Home Assistant 2026.3 to 2026.10**: add the same address to
     [HACS](https://hacs.xyz) as a custom repository (category: Integration).
2. Install **CallTrigger** and restart Home Assistant.
3. Settings → Devices & services → Add integration → **CallTrigger**.
4. Install the **CallTrigger** app on the phone from
   [Google Play](https://play.google.com/store/apps/details?id=it.studiobts.calltrigger).
5. Open the **CallTrigger** panel in the sidebar (admins only), then
   Devices → **Pair a new phone**, and scan the QR code with the app.
6. In the Calls tab create a call and ring the phone with a test call.

There is a single config entry and it has no options: everything is
configured from the panel. Step-by-step instructions, with screenshots, are in
the [installation guide](https://www.calltrigger.app/setup?utm_source=github&utm_medium=referral&utm_campaign=readme&utm_content=installation_guide).

## Free and Pro

The integration is the same for everyone: every feature can be configured in
the panel, and the app applies the plan of each phone.

| | Free | Pro |
| --- | --- | --- |
| Calls received | Unlimited | Unlimited |
| Calls with their own design, per home | 5 (the others ring with a basic screen) | Unlimited |
| Buttons, code and biometric confirmation | Yes | Yes |
| Cameras | Still picture | Live stream |
| Speech (text to speech) | No | Yes |
| Escalation: ring if nobody answered | No | Yes |
| Keep ringing after another phone answered | No | Yes |
| Phones per home | 2 | Unlimited, when every phone of the home is Pro |
| Homes per phone | 1 | Unlimited |

Pro can be tried free for 15 days from the app, without a payment method: at
the end the phone goes back to Free by itself. The Devices tab of the panel
shows the plan of each phone.

## Panel

<p align="center">
  <img src="https://github.com/studiobts/home-assistant-calltrigger/blob/main/docs/images/designer.png?raw=true" alt="Call screen designer in the panel" width="100%">
</p>


The panel (admins only, version shown next to the title) has four tabs:

- **Calls**: create a call from a type (doorbell, intrusion, gas, ...), edit,
  duplicate, enable/disable, delete, or ring a device with a test call;
- **Devices**: paired phones, with rename, revoke and delete (both delete the
  phone's token), and "Pair a new phone": a QR code the app scans, or its
  link opened on the phone itself, for the Home Assistant user you choose
  (valid 10 minutes, once; it holds the external address of Home Assistant,
  or the local one for phones that reach it only at home or through a VPN);
- **History**: the calls saved by CallTrigger (see "Call history" below),
  or the calls since the last restart when the history is off;
- **Settings**: valid for every phone, which receives them with its
  configuration and shows them read-only: HLS buffer and distance from live,
  optional WebRTC away from home through an open port (see below); and, for
  Home Assistant only, the call history and latency tracing.

A new call is created with a wizard; each step must be valid before the next
one opens:

1. **Type**: doorbell, gate, intrusion, fire... picks a ready starting
   design (only when creating a call; the type is not saved);
2. **Call**: name, id, priority, and one or two screens (see "Calls with a
   single screen");
3. **Activation**: triggers and conditions with the native automation
   editors, or "only from automations";
4. **Recipients & ring**: every paired device or chosen devices / users
   (no default: the choice is explicit), timeout, cooldown, audio
   after the answer (loudspeaker or earpiece; each phone can choose its
   own), broadcast, escalation;
5. **Design**: the call screens in a visual designer (below);
6. **Summary**: the data of the call, the problems still to fix and a preview
   with real streams, then save.

An existing call opens on the same steps, all available; saving checks them
all and opens the first one with problems. Home Assistant validates triggers,
conditions, the scripts of the buttons and screens again when saving.

### Designer

Blocks (live stream, snapshot, image, text, speech, entity, entity list,
countdown, spacer, divider, button, background) are dragged into a phone or
into the layers tree, or added with a click, and configured in their
properties with the native Home Assistant fields. Each screen (ringing,
active call) has three zones: top (under the call name), middle (centred in
the free space) and bottom (above the answer buttons). A zone holds rows of
1 to 4 columns; an empty column takes a dropped block. Speech is only for the
active call screen: it is read aloud once the call is answered. Landscape is automatic
(the background full screen, the zones beside it) unless it is customised.
Every change can be undone (Ctrl+Z, Ctrl+Shift+Z).

### Calls with a single screen

Some calls have nothing more to see or hear once answered: a water leak, a
parcel. In the **Call** step choose **Screens: One**: the designer has only
that screen, and the phone shows **Decline** and **Confirm**. Nothing opens
after a confirmation. The types delivery, fire, gas, water leak and critical
fault start this way.

- The first confirmation stops the other phones and the escalation, as an
  answer does.
- With "Keep ringing on the other devices after a confirmation" (Pro) every
  phone confirms or declines on its own. The call ends when all of them did,
  or at the ring timeout.
- The reply of each phone is in the history, in the logbook and in the
  `calltrigger_call_feedback` event.
- On the ringing notification Android writes "Answer": it confirms, and opens
  the screen, silent, until it is closed.
- App versions without this option (0.3.0 and earlier) show Answer, then the
  same screen again until Hang up.

### Preview

The preview shows what the phone shows: live streams, camera pictures, entity
states and templates come from Home Assistant. The phone is chosen among the
paired phones (recognised from the model they report), the favourites and the
catalog ("Others…", with search and filters; the star adds a favourite for
every admin). The catalog is `frontend/src/designer/devices/catalog.json`:
a new model is a new entry with its frame image in `devices/frames`.

Texts, speeches, snapshots and filtered entity lists read their content
when the call starts (data sources: snapshots arrive after the phones ring,
so a slow camera never delays the call); buttons run their action. Both are
created and removed with their blocks.

A button can:

| Button | What it does |
| --- | --- |
| Perform a Home Assistant action | runs one action, as a dashboard button does |
| Start a Home Assistant script | starts a script you choose, for anything with more steps |
| Take over | answers the call, so the other phones stop ringing (unless the call keeps ringing after an answer) |
| Hang up | ends the call |
| Call a phone number | opens the phone dialer with the number |
| Open a web page | opens the address on the phone |

Every button can ask for a confirmation, or for the fingerprint or screen
unlock, before it runs. Actions and scripts can also ask for a code (for
example the alarm PIN), and buttons run by Home Assistant can close the call
afterwards.

Forms use the Home Assistant form elements (`ha-form`, `ha-selector`).

## How it works

```
Home Assistant triggers + conditions   or   calltrigger.trigger_call
        │
        ▼
  call manager ──► collects data (snapshots, templates, active entities)
        │
        ▼
  encrypted push ──► relay ──► FCM ──► app rings
        │
        ▼
  app talks back over the Home Assistant WebSocket API
  (answer, decline, hang up, run action, subscribe to the call)
```

- Pushes are encrypted end to end (AES-256-GCM) with a key generated by the
  app: the relay and Google only see opaque data.
- Home Assistant only makes outbound requests to the relay. The phone
  reaches Home Assistant at its usual address (external, or local at home
  and through a VPN), as the Home Assistant app does.
- Only phones paired with the QR code of the panel (generated by an admin)
  can register and receive calls. Revoking or deleting a phone deletes its
  Home Assistant token, so it loses every access; removing the integration
  does it for every phone. A phone whose token or user is deleted in Home
  Assistant does not ring anymore. The token of a pairing that is not
  completed is deleted after 10-15 minutes.
- The app can only run the actions declared in the call definition, as the
  Home Assistant user the phone was paired for.
- Triggers and conditions use the Home Assistant automation formats and
  editors, and run through the Home Assistant helpers. A button of kind
  action performs one Home Assistant action, chosen as for a dashboard
  button ("Perform action"), with the code typed in the app as its `code`
  field when asked (e.g. to disarm an alarm). A button of kind
  script starts a Home Assistant script you choose (`script.turn_on`, without
  waiting): its mode, traces and editor are Home Assistant's. The script
  receives the variables `code` (typed in the app), `call` (the call and its
  data), `trigger` (as in an automation, when a trigger started the call) and
  the variables of `calltrigger.trigger_call`. Templates of the data sources
  see `trigger` and those variables too. A button whose script
  no longer exists is flagged in the Calls tab.

## Cameras

The app shows a camera as the Home Assistant frontend does: WebRTC and HLS
start together, HLS is shown first and WebRTC replaces it once it has video.
At home WebRTC starts in under a second. Away from home WebRTC usually cannot
connect (mobile carriers put phones behind a shared NAT, and Home Assistant
has no relay server), so the video comes through HLS, with a few seconds of
delay.

When a call starts, the integration starts the HLS stream of every camera
the call may show (stream elements and stream backgrounds), in parallel
with the notification, and keeps it for the whole ringing: by the time the
phone asks for it, it is ready.

Tips, to weigh against their costs:

- **Preload stream** (camera entity settings): the stream is always running,
  so it starts at once even outside calls. Costs a permanent connection to the
  camera and some CPU on Home Assistant.
- **Keyframe interval** (camera settings, also "I-frame" or "GOP"): Home
  Assistant can start a stream only on a keyframe; 1-2 seconds makes the start
  faster than the 4-10 seconds of many cameras, at a slightly higher bitrate.
- **Bitrate of the sub-stream**: on mobile networks a lower bitrate buffers
  less; too low and the picture is poor. Use a sub-stream sized for a phone
  screen rather than the main stream.
- **HLS buffer** (panel settings): video collected before playing. Empty is
  the player default (2500 ms); lower starts sooner but may stutter on mobile
  networks. It does not affect WebRTC.
- **WebRTC away from home through an open port** (panel settings, off by
  default): forward a TCP port of the router to port 18555 of Home Assistant
  (the go2rtc built into Home Assistant) and set the external port, which may
  differ with a destination NAT. Phones away from home then get WebRTC, with
  the lowest delay. It exposes the WebRTC server of Home Assistant to the
  internet: the video is encrypted and a session starts only through an
  authenticated Home Assistant connection, but opening ports is a choice many
  installations avoid. Without it, away from home the video uses HLS.

## Services

The services start and stop a call from your own automations and scripts,
when the triggers of the panel are not enough (or the call is set to "only
from automations").

**`calltrigger.trigger_call`** starts the call `call_id` (the id shown in
the panel) on its recipients. `variables` are available to the templates and
scripts of the call; `overrides.camera_entity` replaces the camera of its
streams and snapshots for this call only. Conditions configured in the panel
apply to panel triggers only: when an automation calls `trigger_call`, the
automation decides. The cooldown of the call still applies: a call started
again before it ends is skipped, without an error. A call that does not exist
or is disabled makes the action fail with an error.

```yaml
action: calltrigger.trigger_call
data:
  call_id: front_door
  variables:
    message: "Package delivered"
  overrides:
    camera_entity: camera.garage
```

To show a variable on the call screen, add a Text block in the designer, set
its **Content** to **Template (data of the call)** and write the name of the
variable in the template: `{{ message | default('Test') }}`. The preview of
the designer and the test calls have no variables, so they show the default.

**`calltrigger.cancel_call`** stops every running call of `call_id`: the
phones stop ringing or end the call.

```yaml
action: calltrigger.cancel_call
data:
  call_id: front_door
```

## Events

The integration fires an event on the Home Assistant bus at every step of a
call, so automations can react to it (for example, turn on a light when
someone answers, or send a notification when nobody does).

| Event | When |
| --- | --- |
| `calltrigger_call_started` | a call starts ringing |
| `calltrigger_call_answered` | a phone answers (`answered_by_name`: its Home Assistant user, or the phone name) |
| `calltrigger_call_declined` | every phone that was ringing declined |
| `calltrigger_call_feedback` | a phone replied to a call with a single screen (`feedback`: `confirmed` or `declined`; `name`: its Home Assistant user, or the phone name) |
| `calltrigger_call_missed` | nobody answered in time (after the escalation, if any) |
| `calltrigger_call_ended` | the call is over, for any reason (`final_state`: `ended`, `declined`, `missed` or `cancelled`) |
| `calltrigger_action_executed` | a button of the call screen was run by Home Assistant (`action_id`); not fired for the buttons that call a number or open a web page, handled by the phone |
| `calltrigger_call_timing` | a phone reported the latency of a call (only with latency tracing, see below) |

Every event carries `call_id` (the running call), `definition_id` (the call
configured in the panel). All but `calltrigger_call_timing` carry `state`.
`calltrigger_call_answered`, `calltrigger_call_feedback` and
`calltrigger_action_executed` also carry the `device_id` and `user_id` of the phone; `calltrigger_call_timing` carries its
`device_id` and the fields listed under "Latency tracing".

```yaml
triggers:
  - trigger: event
    event_type: calltrigger_call_answered
    event_data:
      definition_id: front_door
actions:
  - action: light.turn_on
    target:
      entity_id: light.porch
```

### Call history

The call events are described in the Home Assistant **logbook** ("Front door
answered by Marco on Pixel 8"), kept as long as the recorder keeps its data
(`purge_keep_days`), whatever the settings below.

CallTrigger also keeps its own history (Settings → History, on by default),
shown in the panel History: every call is saved when it ends, with its
latency when traced, without snapshots, in `.storage/calltrigger.history`.
The oldest calls are dropped beyond the chosen limit: a number of calls
(default 200) or an age in days (default 30). Turning the history off deletes
the file; the panel then shows the calls since the last restart.

## Diagnostics

If something does not work, Settings → Devices & services → CallTrigger →
Download diagnostics gives a file with the configuration and the state of
the phones, triggers and recent calls. Tokens and keys, codes and other data
sent by the buttons, phone numbers, addresses, texts, templates, call
variables and webhook ids are redacted. Names stay (calls, buttons, phones,
entities): read the file before attaching it to a public issue.

### Latency tracing

To find out why a phone rings late, turn on **Trace call latency** in the
panel (Settings → Diagnostics). Every call then records how long each step
took, for each phone:

| Field | Step |
| --- | --- |
| `ha_ms` | from the trigger to the push leaving Home Assistant |
| `relay_ms` | push request to the relay, until FCM accepted it (`relay_lookup_ms`, `relay_fcm_ms`, `relay_network_ms`, `relay_cold_start` detail it) |
| `delivery_ms` | from the relay to the phone (FCM; long when the phone is in Doze) |
| `phone_ms` | from the push received to the phone ringing |
| `total_ms` | from the trigger to the phone ringing |
| `open_ms` | from ringing to the call screen (includes the tap on the notification when the phone is unlocked) |
| `load_ms` | from the call screen to the call loaded from Home Assistant |

The phone measures on its own clock and is aligned to Home Assistant with a
round trip; `sync_error_ms` is the largest error of its times.
`fcm_downgraded` tells whether FCM delivered the push at a lower priority
than requested. The phone also reports its state when the push arrived
(Doze, screen, power saving, standby bucket, full-screen permission,
network).

The panel History shows the steps of each call; the diagnostics file
includes them; and the `calltrigger_call_timing` event carries them, so
Home Assistant can keep statistics (for example a template sensor on
`total_ms`). A phone sends its report when it shows the call, or the next
time the app opens: a call already saved in the history is saved again.
