'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadLib, readFixture } = require('./load-lib');

const lib = loadLib();
const fixture = JSON.parse(readFixture('sites.json'));

test('YouTube Music watch URLs reduce to the canonical video URL', () => {
  for (const { in: input, out } of fixture.youtube.watch) {
    assert.equal(lib.youtubeTrackUrl(input), out, input);
  }
});

test('YouTube Music rejects anything that is not a single watch page', () => {
  for (const input of fixture.youtube.rejected) {
    assert.equal(lib.youtubeTrackUrl(input), null, input);
  }
});

test('YouTube time-info yields the total length after the slash', () => {
  for (const { in: input, seconds } of fixture.youtube.timeInfo) {
    assert.equal(lib.youtubeDurationFromTimeInfo(input), seconds, JSON.stringify(input));
  }
  assert.equal(lib.youtubeDurationFromTimeInfo(undefined), null);
});

test('SoundCloud track URLs are canonical: two segments, no query or fragment', () => {
  for (const { in: input, out } of fixture.soundcloud.track) {
    assert.equal(lib.soundcloudTrackUrl(input), out, input);
  }
});

test('SoundCloud rejects profiles, playlists, site pages and foreign hosts', () => {
  for (const input of fixture.soundcloud.rejected) {
    assert.equal(lib.soundcloudTrackUrl(input), null, input);
  }
});

test('ISO 8601 durations from SoundCloud meta are parsed defensively', () => {
  for (const { in: input, seconds } of fixture.soundcloud.isoDuration) {
    assert.equal(lib.isoDurationSeconds(input), seconds, JSON.stringify(input));
  }
  assert.equal(lib.isoDurationSeconds(null), null);
  assert.equal(lib.isoDurationSeconds(42), null);
});

test('m:ss and h:mm:ss clock values', () => {
  assert.equal(lib.clockDurationSeconds('0:05'), 5);
  assert.equal(lib.clockDurationSeconds('12:34'), 754);
  assert.equal(lib.clockDurationSeconds('1:00:00'), 3600);
  assert.equal(lib.clockDurationSeconds('0:00'), null);
  assert.equal(lib.clockDurationSeconds('12:60'), null);
  assert.equal(lib.clockDurationSeconds('1:2'), null);
});

test('trackItem canonicalises the URL, trims text and drops unusable titles', () => {
  assert.deepEqual(
    lib.trackItem('soundcloud', {
      url: 'https://soundcloud.com/some-artist/some_track/?x=1',
      artist: '  Some Artist ',
      title: ' Some Track ',
      duration: 225.4,
    }),
    {
      url: 'https://soundcloud.com/some-artist/some_track',
      artist: 'Some Artist',
      title: 'Some Track',
      duration: 225,
      site: 'soundcloud',
    },
  );
  assert.deepEqual(
    lib.trackItem('youtube', { url: 'https://music.youtube.com/watch?v=dQw4w9WgXcQ', title: 'T', duration: 0 }),
    { url: 'https://music.youtube.com/watch?v=dQw4w9WgXcQ', artist: '', title: 'T', duration: null, site: 'youtube' },
  );
  assert.equal(lib.trackItem('youtube', { url: 'https://music.youtube.com/watch?v=dQw4w9WgXcQ', title: '  ' }), null);
  assert.equal(lib.trackItem('soundcloud', { url: 'https://soundcloud.com/a', title: 'T' }), null);
  assert.equal(lib.trackItem('vimeo', { url: 'https://vimeo.com/1', title: 'T' }), null);
});
