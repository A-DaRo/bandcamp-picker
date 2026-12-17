'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadLib } = require('./load-lib');

const lib = loadLib();
const PREFIX = 'music-queue://match?items=';

function decode(url) {
  assert.ok(url.startsWith(PREFIX), url);
  const body = url.slice(PREFIX.length);
  assert.match(body, /^[A-Za-z0-9_-]+$/);
  return JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
}

test('match URL carries exactly one item with the five match keys', () => {
  const url = lib.buildMatchUrl({
    url: 'https://soundcloud.com/some-artist/some-track',
    artist: 'Some Artist',
    title: 'Some Track',
    duration: 225,
    site: 'soundcloud',
    album: 'ignored',
  });
  assert.deepEqual(decode(url), [{
    url: 'https://soundcloud.com/some-artist/some-track',
    artist: 'Some Artist',
    title: 'Some Track',
    duration: 225,
    site: 'soundcloud',
  }]);
  assert.ok(!url.includes('verified'));
});

test('match URL for YouTube Music and Bandcamp, with unknown duration and artist', () => {
  const yt = decode(lib.buildMatchUrl({ url: 'https://music.youtube.com/watch?v=dQw4w9WgXcQ', artist: '', title: 'Ü ✓', duration: null, site: 'youtube' }));
  assert.deepEqual(yt, [{ url: 'https://music.youtube.com/watch?v=dQw4w9WgXcQ', artist: '', title: 'Ü ✓', duration: null, site: 'youtube' }]);
  const bc = decode(lib.buildMatchUrl({ url: 'https://midriff1.bandcamp.com/track/drain-you', artist: 'Midriff', title: 'Drain You', duration: 205, site: 'bandcamp' }));
  assert.equal(bc[0].site, 'bandcamp');
  assert.equal(bc[0].duration, 205);
});

test('match refuses non-canonical URLs, unknown sites and empty titles', () => {
  assert.throws(() => lib.buildMatchUrl({ url: 'https://music.youtube.com/watch?v=dQw4w9WgXcQ&list=x', title: 'T', site: 'youtube' }), { name: 'TypeError' });
  assert.throws(() => lib.buildMatchUrl({ url: 'https://evil.example/track/a', title: 'T', site: 'bandcamp' }), { name: 'TypeError' });
  assert.throws(() => lib.buildMatchUrl({ url: 'https://soundcloud.com/a/b', title: '', site: 'soundcloud' }), { name: 'TypeError' });
  assert.throws(() => lib.buildMatchUrl({ url: 'https://soundcloud.com/a/b', title: 'T', site: 'spotify' }), { name: 'TypeError' });
  assert.throws(() => lib.buildMatchUrl(null), { name: 'TypeError' });
});

test('add URL carries the site key for every site; Bandcamp keeps its extra keys', () => {
  const items = [
    { url: 'https://soundcloud.com/a/b', artist: 'A', title: 'B', duration: 60, site: 'soundcloud' },
    { url: 'https://music.youtube.com/watch?v=dQw4w9WgXcQ', artist: '', title: 'T', duration: null, site: 'youtube' },
    { url: 'https://x.bandcamp.com/track/t', artist: 'X', title: 'T', album: 'Al', duration: 10, streamable: true, site: 'bandcamp' },
  ];
  const url = lib.buildQueueUrl(items);
  const body = url.slice('music-queue://add?items='.length, -'&verified=1'.length);
  const decoded = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  assert.deepEqual(decoded[0], { url: 'https://soundcloud.com/a/b', artist: 'A', title: 'B', duration: 60, site: 'soundcloud' });
  assert.deepEqual(decoded[1], { url: 'https://music.youtube.com/watch?v=dQw4w9WgXcQ', artist: '', title: 'T', duration: null, site: 'youtube' });
  assert.deepEqual(decoded[2], { url: 'https://x.bandcamp.com/track/t', artist: 'X', title: 'T', album: 'Al', duration: 10, streamable: true, site: 'bandcamp' });
  assert.throws(() => lib.buildQueueUrl([{ url: 'https://soundcloud.com/a/b/c', title: 'T', site: 'soundcloud' }]), { name: 'TypeError' });
});
