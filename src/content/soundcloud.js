/*
 * SoundCloud single-track pages: reads the track at call time and mounts the
 * shared panel. SoundCloud navigates client-side, so the server-rendered meta
 * tags describe the first track only. Order: the rendered track header, then
 * the meta tags when og:url is this track, then document.title. The artist
 * never comes from a meta tag (soundcloud:user is a profile URL).
 */
(function (global) {
  'use strict';

  const lib = global.BandcampPicker;

  function textOf(selector) {
    const node = document.querySelector(selector);
    return node ? lib.collapseSpace(node.textContent) : '';
  }

  function contentOf(selector) {
    const node = document.querySelector(selector);
    return node ? node.getAttribute('content') || '' : '';
  }

  // Returns null when this is not a single-track page, otherwise { item }
  // where item is null when artist or title cannot be read.
  function readTrack() {
    const url = lib.soundcloudTrackUrl(location.href);
    if (!url) {
      return null;
    }
    const headerArtist = textOf('.soundTitle__username');
    const headerTitle = textOf('.soundTitle__title span');
    const metaIsThisTrack = lib.soundcloudTrackUrl(contentOf('meta[property="og:url"]')) === url;
    const documentTitle = lib.soundcloudDocumentTitle(document.title);

    const title = headerTitle
      || (metaIsThisTrack ? lib.collapseSpace(contentOf('meta[property="og:title"]')) : '')
      || (documentTitle ? documentTitle.title : '');
    const artist = headerArtist || (documentTitle ? documentTitle.artist : '');
    const duration = metaIsThisTrack
      ? lib.isoDurationSeconds(contentOf('meta[itemprop="duration"]'))
      : null;

    const item = artist && title ? lib.trackItem('soundcloud', { url, artist, title, duration }) : null;
    return { item };
  }

  lib.mountTrackPanel(readTrack);
})(globalThis);
