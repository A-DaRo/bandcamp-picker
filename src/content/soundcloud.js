/*
 * SoundCloud single-track pages: reads the track from the page at call time
 * and mounts the shared panel. Only the DOM is read; the parsing rules are
 * in lib/sites.js.
 */
(function (global) {
  'use strict';

  const lib = global.BandcampPicker;

  function textOf(selector) {
    const node = document.querySelector(selector);
    return node ? node.textContent : '';
  }

  function contentOf(selector) {
    const node = document.querySelector(selector);
    return node ? node.getAttribute('content') || '' : '';
  }

  function readTrack() {
    return lib.trackItem('soundcloud', {
      url: location.href,
      artist: contentOf('meta[property="soundcloud:user"]') || textOf('.soundTitle__username'),
      title: contentOf('meta[property="og:title"]') || textOf('.soundTitle__title span'),
      duration: lib.isoDurationSeconds(contentOf('meta[itemprop="duration"]')),
    });
  }

  lib.mountTrackPanel(readTrack);
})(globalThis);
