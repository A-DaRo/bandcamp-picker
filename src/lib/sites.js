/*
 * Track identity for the supported sites (Bandcamp, SoundCloud, YouTube
 * Music): canonical track URLs, duration parsing, and the item shape carried
 * by the music-queue:// URLs. Pure functions only: no DOM access and no
 * network. Loaded after lib/tralbum.js (Bandcamp URL rules live there) and
 * before lib/queue-url.js. Classic content script, so no module syntax.
 */
(function (global) {
  'use strict';

  const SITES = ['bandcamp', 'soundcloud', 'youtube'];

  // First path segments on soundcloud.com that are site pages, not users.
  const SOUNDCLOUD_RESERVED = new Set([
    'discover', 'search', 'you', 'stream', 'upload', 'settings', 'charts',
    'people', 'pages', 'terms-of-use', 'messages', 'notifications', 'sets',
  ]);
  const SOUNDCLOUD_SEGMENT = /^[A-Za-z0-9_-]+$/;
  const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
  const ISO_DURATION = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/;
  // h:mm:ss or m:ss, with minutes and seconds below 60 once an hour is present.
  const CLOCK_DURATION = /^(?:(\d+):([0-5]\d):([0-5]\d)|(\d+):([0-5]\d))$/;

  function parseUrl(value, baseUrl) {
    try {
      return new URL(value, baseUrl);
    } catch (error) {
      return null;
    }
  }

  // Canonical https://music.youtube.com/watch?v=<id>; the id is the only
  // query parameter kept. Returns null for any other URL.
  function youtubeTrackUrl(value, baseUrl) {
    const url = parseUrl(value, baseUrl);
    if (!url || url.protocol !== 'https:' || url.hostname !== 'music.youtube.com' || url.pathname !== '/watch') {
      return null;
    }
    const id = url.searchParams.get('v');
    return id && YOUTUBE_ID.test(id) ? 'https://music.youtube.com/watch?v=' + id : null;
  }

  // Canonical https://soundcloud.com/<user>/<track>: exactly two path
  // segments, no query, no fragment, no trailing slash. Site pages and
  // playlist (/sets/) paths are rejected.
  function soundcloudTrackUrl(value, baseUrl) {
    const url = parseUrl(value, baseUrl);
    if (!url || url.protocol !== 'https:' || url.hostname !== 'soundcloud.com') {
      return null;
    }
    const parts = url.pathname.replace(/\/+$/, '').split('/');
    if (parts.length !== 3 || parts[0] !== '') {
      return null;
    }
    const user = parts[1];
    const track = parts[2];
    if (!SOUNDCLOUD_SEGMENT.test(user) || !SOUNDCLOUD_SEGMENT.test(track)) {
      return null;
    }
    if (SOUNDCLOUD_RESERVED.has(user.toLowerCase()) || track.toLowerCase() === 'sets') {
      return null;
    }
    return 'https://soundcloud.com/' + user + '/' + track;
  }

  function canonicalTrackUrl(site, value, baseUrl) {
    const lib = global.BandcampPicker;
    switch (site) {
      case 'bandcamp':
        return lib.bandcampTrackUrl(value, baseUrl);
      case 'soundcloud':
        return soundcloudTrackUrl(value, baseUrl);
      case 'youtube':
        return youtubeTrackUrl(value, baseUrl);
      default:
        return null;
    }
  }

  // ISO 8601 time duration as published in <meta itemprop="duration">, for
  // example PT3M45S or PT1H2M. Returns whole seconds, or null.
  function isoDurationSeconds(text) {
    if (typeof text !== 'string') {
      return null;
    }
    const match = ISO_DURATION.exec(text.trim());
    if (!match || (match[1] === undefined && match[2] === undefined && match[3] === undefined)) {
      return null;
    }
    const total = Math.round(
      Number(match[1] || 0) * 3600 + Number(match[2] || 0) * 60 + Number(match[3] || 0),
    );
    return total > 0 ? total : null;
  }

  // "m:ss" or "h:mm:ss" as shown on player bars. Returns whole seconds, or null.
  function clockDurationSeconds(text) {
    if (typeof text !== 'string') {
      return null;
    }
    const match = CLOCK_DURATION.exec(text.trim());
    if (!match) {
      return null;
    }
    const total = match[3] !== undefined
      ? Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3])
      : Number(match[4]) * 60 + Number(match[5]);
    return total > 0 ? total : null;
  }

  // YouTube Music shows "elapsed / total" in .time-info; the total is the
  // part after the slash.
  function youtubeDurationFromTimeInfo(text) {
    if (typeof text !== 'string') {
      return null;
    }
    const parts = text.split('/');
    return parts.length === 2 ? clockDurationSeconds(parts[1]) : null;
  }

  function normalizeDuration(value) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
      return null;
    }
    const seconds = Math.round(value);
    return seconds > 0 ? seconds : null;
  }

  // Trims and collapses runs of whitespace, as rendered text often has them.
  function collapseSpace(value) {
    return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
  }

  // SoundCloud's document title, live form:
  //   "Stream <title> by <artist> | Listen online for free on SoundCloud"
  // Titles may contain " by " themselves, so the artist is split off at the
  // last " by ". Returns { artist, title } or null.
  function soundcloudDocumentTitle(text) {
    if (typeof text !== 'string') {
      return null;
    }
    const head = collapseSpace(text)
      .replace(/\s*\|\s*Listen online.*$/i, '')
      .replace(/^Stream\s+/i, '');
    const at = head.lastIndexOf(' by ');
    if (at === -1) {
      return null;
    }
    const title = head.slice(0, at).trim();
    const artist = head.slice(at + 4).trim();
    return title && artist ? { artist, title } : null;
  }

  // Builds one queue item from raw page values, or returns null when the URL
  // is not a canonical track of the site or the title is empty.
  function trackItem(site, fields) {
    const raw = fields || {};
    const url = canonicalTrackUrl(site, raw.url);
    const title = collapseSpace(raw.title);
    if (!url || !title) {
      return null;
    }
    return {
      url,
      artist: collapseSpace(raw.artist),
      title,
      duration: normalizeDuration(raw.duration),
      site,
    };
  }

  global.BandcampPicker = Object.assign({}, global.BandcampPicker, {
    SITES,
    canonicalTrackUrl,
    youtubeTrackUrl,
    soundcloudTrackUrl,
    isoDurationSeconds,
    clockDurationSeconds,
    youtubeDurationFromTimeInfo,
    normalizeDuration,
    collapseSpace,
    soundcloudDocumentTitle,
    trackItem,
  });
})(globalThis);
