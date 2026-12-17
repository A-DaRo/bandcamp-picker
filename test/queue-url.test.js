'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadLib, readFixture } = require('./load-lib');

const lib = loadLib();
const PREFIX = 'music-queue://add?items=';
const SUFFIX = '&verified=1';

function decode(url) {
  const body = url.slice(PREFIX.length, url.length - SUFFIX.length);
  return JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
}

test('builds one music-queue URL with base64url items and verified=1', () => {
  const data = lib.parseTralbum(readFixture('album-pocket.json'));
  const items = lib.itemsFromTralbum(data, { pageUrl: 'https://midriff1.bandcamp.com/album/pocket' });
  const url = lib.buildQueueUrl(items.slice(0, 2));
  assert.ok(url.startsWith(PREFIX));
  assert.ok(url.endsWith(SUFFIX));
  assert.match(url.slice(PREFIX.length, -SUFFIX.length), /^[A-Za-z0-9_-]+$/);
  assert.deepEqual(decode(url), [
    { url: 'https://midriff1.bandcamp.com/track/drain-you', artist: 'Midriff', title: 'Drain You', album: 'Pocket', duration: 205, streamable: true, site: 'bandcamp' },
    { url: 'https://midriff1.bandcamp.com/track/wintering', artist: 'Midriff', title: 'Wintering', album: 'Pocket', duration: 196, streamable: true, site: 'bandcamp' },
  ]);
});

test('non-ASCII titles survive the round trip', () => {
  const item = { url: 'https://x.bandcamp.com/track/a', artist: 'Ärzte', title: 'Ünïcode ✓ 漢字', album: '', duration: null, streamable: false, site: 'bandcamp' };
  const decoded = decode(lib.buildQueueUrl([item]));
  assert.equal(decoded[0].artist, 'Ärzte');
  assert.equal(decoded[0].title, 'Ünïcode ✓ 漢字');
  assert.equal(decoded[0].duration, null);
  assert.equal(decoded[0].streamable, false);
});

test('refuses empty lists, oversized lists and non-Bandcamp URLs', () => {
  assert.throws(() => lib.buildQueueUrl([]), { name: 'RangeError' });
  assert.throws(() => lib.buildQueueUrl(null), { name: 'RangeError' });
  const many = Array.from({ length: 101 }, (_, i) => ({ url: 'https://x.bandcamp.com/track/t' + i, title: 't' }));
  assert.throws(() => lib.buildQueueUrl(many), { name: 'RangeError' });
  assert.throws(() => lib.buildQueueUrl([{ url: 'https://evil.example/track/a', title: 'a' }]), { name: 'TypeError' });
  assert.throws(() => lib.buildQueueUrl([{ url: 'https://x.bandcamp.com/track/a', title: '' }]), { name: 'TypeError' });
});

test('base64UrlEncode has no padding and no + or / characters', () => {
  const encoded = lib.base64UrlEncode('>>>???~~~');
  assert.ok(!/[+/=]/.test(encoded));
  assert.equal(Buffer.from(encoded, 'base64url').toString('utf8'), '>>>???~~~');
});
