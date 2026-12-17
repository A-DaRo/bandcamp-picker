/*
 * YouTube Music watch pages: reads the playing track from the player bar at
 * call time and mounts the shared panel. Only the DOM is read; the parsing
 * rules are in lib/sites.js.
 */
(function (global) {
  'use strict';

  const lib = global.BandcampPicker;

  function textOf(selector) {
    const node = document.querySelector(selector);
    return node ? node.textContent : '';
  }

  // Returns null when this is not a watch page, otherwise { item } where
  // item is null when the title cannot be read.
  function readTrack() {
    if (!lib.youtubeTrackUrl(location.href)) {
      return null;
    }
    const item = lib.trackItem('youtube', {
      url: location.href,
      artist: textOf('ytmusic-player-bar .byline a'),
      title: textOf('ytmusic-player-bar .title'),
      duration: lib.youtubeDurationFromTimeInfo(textOf('ytmusic-player-bar .time-info')),
    });
    return { item };
  }

  lib.mountTrackPanel(readTrack);
})(globalThis);
