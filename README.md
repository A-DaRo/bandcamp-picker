# Music Picker

A Firefox extension that adds picking controls to Bandcamp, SoundCloud and
YouTube Music pages. Bandcamp album and track pages get checkboxes and buttons;
SoundCloud and YouTube Music track pages get a small floating panel. Picked
tracks are handed to a local music queue through a `music-queue://` URL, and a
track can be sent to be matched across the three services. The extension makes
no network requests, stores nothing, and asks for no permissions beyond its
content scripts on those sites.

## What it does

- Bandcamp album pages (`https://*.bandcamp.com/album/*`): a checkbox before each
  track row, a "Match" button on each row, and a small panel with "Add selected"
  (with a count) and "Add album". Tracks handed off during the current page view
  are marked "queued"; the marks are gone after a reload.
- Bandcamp track pages (`https://*.bandcamp.com/track/*`): "Add to music queue"
  and "Match" buttons.
- SoundCloud single-track pages (`https://soundcloud.com/*`, not playlists or
  site pages) and YouTube Music watch pages (`https://music.youtube.com/*`, only
  `/watch?v=`): a panel in the bottom-right corner with "Add to music queue" and
  "Match". The panel names the track it will send ("Match: artist — title"),
  and both buttons read the page again when clicked. The panel follows
  client-side navigation, so it appears and disappears without a reload.
- Works in light and dark color schemes, uses real buttons and checkboxes with
  labels, and shows focus rings, so it can be used from the keyboard.

Bandcamp metadata comes from the page's own `script[data-tralbum]` JSON
(`current.title` for the album name, `artist`, and `trackinfo[]` with `title`,
`duration`, `title_link`, `track_num`, `file`, `streaming`). Album names on
track pages come from `#name-section h3.albumTitle .fromAlbum`, because the
track page JSON does not carry them. Stream URLs in `file` are never read or
forwarded: only whether an audio file is listed.

SoundCloud reads the track header first (`.soundTitle__username` and
`.soundTitle__title span`), so it follows client-side navigation. The meta tags
(`og:title`, `itemprop="duration"` as ISO 8601) are used only when `og:url` is
the current track, and `document.title` is the last resort. A track whose artist
or title cannot be read is not sent; the panel says so and disables its buttons. YouTube Music reads the
player bar: `.title`, the first link in `.byline`, and the part after the slash
in `.time-info`.

## URL contract

Each click makes one navigation to one of two forms. Both carry the same
encoding: `items` is the base64url encoding (RFC 4648 section 5, no `=`
padding) of the UTF-8 bytes of a JSON array.

Add (from the picking controls):

```
music-queue://add?items=<base64url(JSON array of 1 to 100 objects)>&verified=1
```

- `verified=1` is always present: every track was picked by the user.

Match (from a "Match" button; exactly one item):

```
music-queue://match?items=<base64url(JSON array with exactly 1 object)>
```

- There is no `verified` parameter on `match`.

Item keys:

| key        | type            | meaning                                                                 |
|------------|-----------------|-------------------------------------------------------------------------|
| `url`      | string          | canonical track URL of the site (see below)                             |
| `artist`   | string          | track artist; may be `""`                                               |
| `title`    | string          | track title, never empty                                                |
| `duration` | integer or null | length in whole seconds, or `null` when unknown                         |
| `site`     | string          | `"youtube"`, `"soundcloud"` or `"bandcamp"`                             |

Add items for Bandcamp also carry `album` (may be `""`) and `streamable`
(`false` when the page lists no audio file for the track). Match items never
carry those two keys.

Canonical URLs:

- YouTube Music: `https://music.youtube.com/watch?v=<11-character id>`; the
  `v` parameter is the only one kept.
- SoundCloud: `https://soundcloud.com/<user>/<track>`, with no query, fragment
  or trailing slash.
- Bandcamp: `https://<artist>.bandcamp.com/track/<slug>`, with no query or
  fragment.

Example decoded match item array:

```json
[{"url":"https://soundcloud.com/some-artist/some-track","artist":"Some Artist","title":"Some Track","duration":225,"site":"soundcloud"}]
```

The host handler must not trust the URL: it should check the scheme is
`https`, the host is one of the three sites, and the path matches that site's
track form, and it should accept `duration: null`. The add-on builds the URLs
in `src/lib/queue-url.js` and the site rules in `src/lib/sites.js`; the unit
tests in `test/` pin the formats.

Firefox asks the user to confirm the external application when the URL is
opened, so one click gives at most one prompt.

## Why Manifest V2

In Manifest V3 the sites an add-on runs on are permissions the user grants. Firefox
asks for them when an add-on is installed from a page, but never for an add-on
copied into a profile's `extensions` folder, which is how the web apps get this one:
it then loads and runs on no page. In Manifest V2 the content-script matches come
with the install. The add-on uses only content scripts, so nothing else differs.

## Layout

```
src/manifest.json               MV2 manifest, content script match patterns
src/content/picker.js           Bandcamp album and track pages (DOM only, no network)
src/content/track-panel.js      floating panel for single-track pages (DOM only)
src/content/soundcloud.js       SoundCloud track reader
src/content/youtube-music.js    YouTube Music watch page reader
src/lib/tralbum.js              pure: parse data-tralbum, build Bandcamp items
src/lib/sites.js                pure: canonical track URLs, duration parsers, items
src/lib/queue-url.js            pure: build the music-queue add and match URLs
test/                           node:test unit tests and fixtures
```

Fixtures in `test/fixtures/` are metadata from a public Bandcamp album and
track page, with the stream URLs replaced by a placeholder, and sample URLs and
durations for the other two sites.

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

The unsigned build is `dist/music_picker-0.2.1.zip` (`dist/` is git-ignored).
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

## Privacy

The add-on makes no network requests and stores nothing: no cookies, no local
storage, no history. It reads the text of the page it runs on (track metadata
only) and hands it to the local handler through the URL above. It has no
permissions beyond its content scripts on the three sites.

## Limits

- Verified against saved Bandcamp album and track pages (selectors and JSON
  fields above). The SoundCloud and YouTube Music selectors were written from
  the page structure described in the add-on design and have not been checked
  against a live page; the first real session on each site is the test.
- The panel's content scripts run only on the matched pages. Because
  YouTube Music changes page without reloading, the script is matched on the
  whole `music.youtube.com` site and does nothing outside `/watch?v=`.
- Hand-off relies on Firefox's external protocol prompt; if no handler is
  registered for `music-queue`, Firefox shows its own error and the page stays.

## License

MIT, see `LICENSE`.
