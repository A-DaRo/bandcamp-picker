# Bandcamp Picker

A Firefox extension that adds a checkbox to each track of a Bandcamp album and
a button to Bandcamp track pages. Picked tracks are handed to the local music
queue through a `music-queue://` URL. The extension makes no network requests,
stores nothing, and asks for no permissions beyond its content script on
Bandcamp pages.

## What it does

- Album pages (`https://*.bandcamp.com/album/*`): a checkbox before each track
  row, a small panel with "Add selected" (with a count) and "Add album".
  Tracks handed off during the current page view are marked "queued"; the
  marks are gone after a reload.
- Track pages (`https://*.bandcamp.com/track/*`): one "Add to music queue" button.
- Works in light and dark color schemes, uses real buttons and checkboxes with
  labels, and shows focus rings, so it can be used from the keyboard.

Track metadata comes from the page's own `script[data-tralbum]` JSON
(`current.title` for the album name, `artist`, and `trackinfo[]` with `title`,
`duration`, `title_link`, `track_num`, `file`, `streaming`). Album names on
track pages come from `#name-section h3.albumTitle .fromAlbum`, because the
track page JSON does not carry them. Stream URLs in `file` are never read or
forwarded: only whether an audio file is listed.

## URL contract

Each click on "Add selected", "Add album" or "Add to music queue" makes one
navigation:

```
music-queue://add?items=<base64url(JSON)>&verified=1
```

- `items` is the base64url encoding (RFC 4648 section 5, no `=` padding) of the
  UTF-8 bytes of a JSON array with 1 to 100 objects.
- `verified=1` is always present: every track was picked by the user.
- Each item object has these keys:

| key          | type            | meaning                                                  |
|--------------|-----------------|----------------------------------------------------------|
| `url`        | string          | canonical `https://<artist>.bandcamp.com/track/<slug>` (no query or fragment) |
| `artist`     | string          | track artist, or the album artist; may be `""`           |
| `title`      | string          | track title, never empty                                 |
| `album`      | string          | album name; may be `""`                                  |
| `duration`   | integer or null | length in whole seconds, or `null` when unknown          |
| `streamable` | boolean         | `false` when the page lists no audio file for the track  |

Example decoded item array:

```json
[{"url":"https://midriff1.bandcamp.com/track/drain-you","artist":"Midriff","title":"Drain You","album":"Pocket","duration":205,"streamable":true}]
```

The host handler must not trust the URL: it should check the scheme is
`https`, the host ends in `.bandcamp.com` and the path starts with `/track/`,
and it should accept `duration: null`. The add-on builds the URL in
`src/lib/queue-url.js`; the unit tests in `test/queue-url.test.js` pin the
format.

Firefox asks the user to confirm the external application when the URL is
opened, so one click gives at most one prompt.

## Layout

```
src/manifest.json          MV3 manifest, content script match patterns
src/content/picker.js      page integration (DOM only, no network)
src/lib/tralbum.js         pure: parse data-tralbum, build items
src/lib/queue-url.js       pure: build the music-queue URL
test/                      node:test unit tests and fixtures
```

Fixtures in `test/fixtures/` are metadata from a public Bandcamp album and
track page, with the stream URLs replaced by a placeholder.

## Development

Unit tests (Node.js 24 is enough; no dependencies to install):

```
nix shell nixpkgs#nodejs_24 -c node --test
```

Lint and build (web-ext is fetched on demand, nothing is installed in the repo):

```
nix shell nixpkgs#nodejs_24 -c npx --yes web-ext@8 lint -s src
nix shell nixpkgs#nodejs_24 -c npx --yes web-ext@8 build -s src -a dist
```

The unsigned build is `dist/bandcamp_picker-0.1.0.zip` (`dist/` is git-ignored).
`web-ext` names unsigned builds `.zip`; the signed output is the `.xpi`.

## Signing (unlisted, done by the maintainer)

The API keys come from the environment and must never be committed:

```
export AMO_JWT_ISSUER=...   # from addons.mozilla.org developer hub
export AMO_JWT_SECRET=...
nix shell nixpkgs#nodejs_24 -c npx --yes web-ext@8 sign \
  -s src -a dist --channel unlisted \
  --api-key "$AMO_JWT_ISSUER" --api-secret "$AMO_JWT_SECRET"
```

The signed file is written to `dist/` as an `.xpi`. Attach it to a GitHub
release of this repository.

## Consumption by the NixOS configuration

The NixOS configuration pins the signed `.xpi` by URL and SHA-256 with
`fetchurl`, and installs it through Firefox's enterprise policies
(`ExtensionSettings`, keyed by `bandcamp-picker@a-daro.github.io`). Updating
the add-on means: build, sign, create a release, then update the URL and hash
in the configuration. The hash is over the signed file.

## Limits

- Verified against saved Bandcamp album and track pages (selectors and JSON
  fields above). The DOM behaviour in a live Firefox session was not exercised
  in this repository; that check belongs to the first real install.
- Hand-off relies on Firefox's external protocol prompt; if no handler is
  registered for `music-queue`, Firefox shows its own error and the page stays.

## License

MIT, see `LICENSE`.
