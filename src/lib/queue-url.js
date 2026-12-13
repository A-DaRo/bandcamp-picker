/*
 * Builds the music-queue:// URL that hands picked tracks to the host.
 * The URL contract is documented in README.md ("URL contract").
 * Pure functions only. Loaded after lib/tralbum.js.
 */
(function (global) {
  'use strict';

  const PREFIX = 'music-queue://add?';
  const MAX_ITEMS = 100;

  function toWire(item) {
    return {
      url: item.url,
      artist: item.artist || '',
      title: item.title,
      album: item.album || '',
      duration: item.duration || null,
      streamable: item.streamable === true,
    };
  }

  // base64url without padding, over the UTF-8 bytes of the text.
  function base64UrlEncode(text) {
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 1) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  // Throws for an empty list, too many items, or an item whose url is not a
  // Bandcamp track page. Otherwise returns one music-queue URL.
  function buildQueueUrl(items) {
    const bandcamp = global.BandcampPicker;
    if (!Array.isArray(items) || items.length === 0) {
      throw new RangeError('no tracks to queue');
    }
    if (items.length > MAX_ITEMS) {
      throw new RangeError('too many tracks in one hand-off (max ' + MAX_ITEMS + ')');
    }
    for (const item of items) {
      if (!item || bandcamp.bandcampTrackUrl(item.url) !== item.url || !item.title) {
        throw new TypeError('item is not a Bandcamp track: ' + JSON.stringify(item && item.url));
      }
    }
    const json = JSON.stringify(items.map(toWire));
    return PREFIX + 'items=' + base64UrlEncode(json) + '&verified=1';
  }

  global.BandcampPicker = Object.assign({}, global.BandcampPicker, {
    buildQueueUrl,
    base64UrlEncode,
  });
})(globalThis);
