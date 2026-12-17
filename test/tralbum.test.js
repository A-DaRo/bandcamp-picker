'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadLib, readFixture } = require('./load-lib');

const lib = loadLib();
const ALBUM_URL = 'https://midriff1.bandcamp.com/album/pocket';
const TRACK_URL = 'https://midriff1.bandcamp.com/track/drain-you';

test('parseTralbum rejects text that is not a tralbum object', () => {
  assert.throws(() => lib.parseTralbum('not json'), { name: 'SyntaxError' });
  assert.throws(() => lib.parseTralbum('{"current":{}}'), { name: 'TypeError' });
  assert.throws(() => lib.parseTralbum('null'), { name: 'TypeError' });
});

test('album fixture yields one item per track in order', () => {
  const data = lib.parseTralbum(readFixture('album-pocket.json'));
  const items = lib.itemsFromTralbum(data, { pageUrl: ALBUM_URL });
  assert.equal(items.length, 6);
  assert.deepEqual(items[0], {
    url: TRACK_URL,
    artist: 'Midriff',
    title: 'Drain You',
    album: 'Pocket',
    duration: 205,
    streamable: true,
    site: 'bandcamp',
  });
  assert.deepEqual(items.map((item) => item.title), [
    'Drain You', 'Wintering', 'Vice', 'Sedative', 'Pulling Teeth', 'Six Feet Deep',
  ]);
});

test('durations are rounded to whole seconds; short tracks are not dropped', () => {
  const data = lib.parseTralbum(readFixture('album-pocket.json'));
  const items = lib.itemsFromTralbum(data, { pageUrl: ALBUM_URL });
  assert.equal(items[3].title, 'Sedative');
  assert.equal(items[3].duration, 15);
  assert.equal(items[4].duration, 295);
});

test('track page yields one item, album name comes from the page', () => {
  const data = lib.parseTralbum(readFixture('track-drain-you.json'));
  const items = lib.itemsFromTralbum(data, { pageUrl: TRACK_URL, albumTitle: 'Pocket' });
  assert.deepEqual(items, [{
    url: TRACK_URL,
    artist: 'Midriff',
    title: 'Drain You',
    album: 'Pocket',
    duration: 205,
    streamable: true,
    site: 'bandcamp',
  }]);
});

test('items never carry stream URLs or other page payload', () => {
  const data = lib.parseTralbum(readFixture('track-drain-you.json'));
  const items = lib.itemsFromTralbum(data, { pageUrl: TRACK_URL, albumTitle: 'Pocket' });
  assert.ok(!JSON.stringify(items).includes('placeholder-not-a-stream'));
  assert.deepEqual(Object.keys(items[0]).sort(), ['album', 'artist', 'duration', 'site', 'streamable', 'title', 'url']);
});

test('links that are not Bandcamp track pages are skipped', () => {
  const data = {
    item_type: 'album',
    artist: 'X',
    current: { type: 'album', title: 'Y' },
    trackinfo: [
      { title: 'Foreign', title_link: 'https://evil.example/track/a' },
      { title: 'Plain http', title_link: 'http://x.bandcamp.com/track/b' },
      { title: 'Script', title_link: 'javascript:alert(1)' },
      { title: 'Album path', title_link: '/album/c' },
      { title: 'Lookalike', title_link: 'https://bandcamp.com.evil.example/track/d' },
      { title: 'Missing link' },
      { title: '   ', title_link: '/track/e' },
      { title: 'Good', title_link: '/track/good?from=x#frag' },
    ],
  };
  const items = lib.itemsFromTralbum(data, { pageUrl: ALBUM_URL });
  assert.deepEqual(items.map((item) => item.url), ['https://midriff1.bandcamp.com/track/good']);
});

test('streamable needs an audio file or streaming flag; artist falls back to the album artist', () => {
  const data = {
    item_type: 'album',
    artist: 'Album Artist',
    current: { type: 'album', title: 'Album' },
    trackinfo: [
      { title: 'No file', title_link: '/track/no-file', file: null, streaming: 0, artist: null },
      { title: 'File', title_link: '/track/file', file: { 'mp3-128': 'x' }, streaming: 0, artist: 'Guest' },
      { title: 'Flag only', title_link: '/track/flag', streaming: 1, duration: 0 },
    ],
  };
  const items = lib.itemsFromTralbum(data, { pageUrl: ALBUM_URL });
  assert.deepEqual(items.map((item) => item.streamable), [false, true, true]);
  assert.deepEqual(items.map((item) => item.artist), ['Album Artist', 'Guest', 'Album Artist']);
  assert.equal(items[2].duration, null);
});

test('bandcampTrackUrl returns the canonical https track URL only', () => {
  assert.equal(lib.bandcampTrackUrl('/track/a-b?x=1#y', ALBUM_URL), 'https://midriff1.bandcamp.com/track/a-b');
  assert.equal(lib.bandcampTrackUrl('http://midriff1.bandcamp.com/track/a'), null);
  assert.equal(lib.bandcampTrackUrl('https://bandcamp.com/track/a'), null);
  assert.equal(lib.bandcampTrackUrl(undefined, ALBUM_URL), null);
});
