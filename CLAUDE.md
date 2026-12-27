# CallTrigger for Home Assistant

CallTrigger is in production: the app is published on Google Play and this
integration is installed through HACS.

## Compatibility

- Every change must keep working with all the app versions already installed
  and with the configuration and stored data of existing installations.
  Users update the app and the integration at different times.
- The app protocol (docs/app-protocol.md) must keep accepting what published
  app versions send and keep answering in a form they understand.
- When a change needs extra work to support old versions or existing
  installations (a storage migration, a second protocol version, keeping old
  fields, a forced update), stop and ask the maintainer first, explaining the
  options. Never implement it silently: it needs explicit approval, and the
  maintainer may decide not to do it.

## Versions

- Releases follow semantic versioning; the manifest version comes from the
  release tag (release.yml). The maintainer decides when a new version is
  released and how much it increases, and pushes the tags. Do not change
  version numbers on your own.
- The app protocol version changes only for an incompatible change, which
  falls under the compatibility rule above.
