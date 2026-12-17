/*
 * Reads the track metadata that Bandcamp embeds in the page as the
 * data-tralbum attribute of a script element. Pure functions only: no DOM
 * access and no network. Loaded as a classic content script, so no module
 * syntax is used.
 */
(function (global) {
  'use strict';

  function str(value) {
    return typeof value === 'string' ? value : '';
  }

  // Parses the attribute value. Throws when it is not a tralbum object.
  function parseTralbum(text) {
    const data = JSON.parse(text);
    if (!data || typeof data !== 'object' || !Array.isArray(data.trackinfo)) {
      throw new TypeError('data-tralbum does not describe tracks');
    }
    return data;
  }

  // Returns the canonical https URL of a Bandcamp track page (no query, no
  // fragment), or null when the value is not one. Only artist subdomains of
  // bandcamp.com with a /track/ path are accepted.
  function bandcampTrackUrl(value, baseUrl) {
    let url;
    try {
      url = new URL(value, baseUrl);
    } catch (error) {
      return null;
    }
    const host = url.hostname;
    const hostAllowed = host.endsWith('.bandcamp.com');
    if (url.protocol !== 'https:' || !hostAllowed || !url.pathname.startsWith('/track/')) {
      return null;
    }
    return 'https://' + host + url.pathname;
  }

  // Streamable means the page lists an audio file for the track, or the
  // streaming flag is set. The stream URLs themselves are never read.
  function isStreamable(track) {
    const files = track.file;
    if (files && typeof files === 'object' && Object.keys(files).length > 0) {
      return true;
    }
    return track.streaming === 1;
  }

  function durationSeconds(value) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
      return null;
    }
    const seconds = Math.round(value);
    return seconds > 0 ? seconds : null;
  }

  // Turns the tralbum data into queue items, in track order. Options:
  //   pageUrl:    URL of the page the data came from (resolves relative links)
  //   albumTitle: album name when the data does not contain it (track pages)
  // Each item: { url, artist, title, album, duration (seconds or null), streamable, site }.
  function itemsFromTralbum(data, options) {
    const opts = options || {};
    const baseUrl = opts.pageUrl;
    const isAlbum = data.item_type === 'album' || (data.current && data.current.type === 'album');
    const album = str(opts.albumTitle).trim() || (isAlbum ? str(data.current && data.current.title).trim() : '');
    const fallbackArtist = str(data.artist).trim();
    const items = [];
    for (const track of data.trackinfo) {
      if (!track || typeof track !== 'object') {
        continue;
      }
      const link = track.title_link || (data.item_type === 'track' ? baseUrl : undefined);
      const url = bandcampTrackUrl(link, baseUrl);
      const title = str(track.title).trim();
      if (!url || !title) {
        continue;
      }
      items.push({
        url,
        artist: str(track.artist).trim() || fallbackArtist,
        title,
        album,
        duration: durationSeconds(track.duration),
        streamable: isStreamable(track),
        site: 'bandcamp',
      });
    }
    return items;
  }

  global.BandcampPicker = Object.assign({}, global.BandcampPicker, {
    parseTralbum,
    bandcampTrackUrl,
    isStreamable,
    itemsFromTralbum,
  });
})(globalThis);
