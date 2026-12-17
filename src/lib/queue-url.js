/*
 * Builds the music-queue:// URLs that hand tracks to the host: "add" for a
 * list of picked tracks, "match" for one track to be matched across services.
 * The URL contract is documented in README.md ("URL contract").
 * Pure functions only. Loaded after lib/tralbum.js and lib/sites.js.
 */
(function (global) {
  'use strict';

  const ADD_PREFIX = 'music-queue://add?';
  const MATCH_PREFIX = 'music-queue://match?';
  const MAX_ITEMS = 100;

  // Wire shape of one "add" item. Bandcamp items keep their album and
  // streamable keys; the other sites send the common keys only.
  function toWire(item) {
    const common = {
      url: item.url,
      artist: item.artist || '',
      title: item.title,
      duration: global.BandcampPicker.normalizeDuration(item.duration),
    };
    if (item.site === 'bandcamp') {
      return Object.assign(common, {
        album: item.album || '',
        streamable: item.streamable === true,
        site: item.site,
      });
    }
    return Object.assign(common, { site: item.site });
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

  // Throws unless the item is a track of a supported site, in canonical form
  // and with a title.
  function assertTrack(item) {
    const lib = global.BandcampPicker;
    const ok = item && typeof item === 'object'
      && typeof item.title === 'string' && item.title.trim() !== ''
      && lib.canonicalTrackUrl(item.site, item.url) === item.url;
    if (!ok) {
      throw new TypeError('item is not a supported track: ' + JSON.stringify(item && item.url));
    }
  }

  // Throws for an empty list, too many items, or an item that is not a
  // canonical track. Otherwise returns one music-queue "add" URL.
  function buildQueueUrl(items) {
    if (!Array.isArray(items) || items.length === 0) {
      throw new RangeError('no tracks to queue');
    }
    if (items.length > MAX_ITEMS) {
      throw new RangeError('too many tracks in one hand-off (max ' + MAX_ITEMS + ')');
    }
    items.forEach(assertTrack);
    const json = JSON.stringify(items.map(toWire));
    return ADD_PREFIX + 'items=' + base64UrlEncode(json) + '&verified=1';
  }

  // One track to match across services: a music-queue "match" URL whose
  // items array holds exactly one object.
  function buildMatchUrl(item) {
    assertTrack(item);
    const wire = {
      url: item.url,
      artist: item.artist || '',
      title: item.title,
      duration: global.BandcampPicker.normalizeDuration(item.duration),
      site: item.site,
    };
    return MATCH_PREFIX + 'items=' + base64UrlEncode(JSON.stringify([wire]));
  }

  global.BandcampPicker = Object.assign({}, global.BandcampPicker, {
    buildQueueUrl,
    buildMatchUrl,
    base64UrlEncode,
  });
})(globalThis);
