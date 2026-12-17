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

test('SoundCloud document title: artist is split off at the last " by " before the site suffix', () => {
  assert.deepEqual(
    lib.soundcloudDocumentTitle('Stream Flickermood by Forss | Listen online for free on SoundCloud'),
    { artist: 'Forss', title: 'Flickermood' },
  );
  assert.deepEqual(
    lib.soundcloudDocumentTitle('Stream Made by Hand by Some Band | Listen online for free on SoundCloud'),
    { artist: 'Some Band', title: 'Made by Hand' },
  );
  assert.deepEqual(
    lib.soundcloudDocumentTitle('  Stream   Spaced\n Title  by  Artist Name  | Listen online '),
    { artist: 'Artist Name', title: 'Spaced Title' },
  );
  assert.deepEqual(lib.soundcloudDocumentTitle('Flickermood by Forss'), { artist: 'Forss', title: 'Flickermood' });
  assert.equal(lib.soundcloudDocumentTitle('SoundCloud'), null);
  assert.equal(lib.soundcloudDocumentTitle('Stream Nameless | Listen online for free on SoundCloud'), null);
  assert.equal(lib.soundcloudDocumentTitle(' by Nobody | Listen online'), null);
  assert.equal(lib.soundcloudDocumentTitle(undefined), null);
});

test('trackItem collapses whitespace in title and artist', () => {
  assert.deepEqual(
    lib.trackItem('soundcloud', { url: 'https://soundcloud.com/a/b', artist: ' A\n  B ', title: 'T \t U' }),
    { url: 'https://soundcloud.com/a/b', artist: 'A B', title: 'T U', duration: null, site: 'soundcloud' },
  );
});
