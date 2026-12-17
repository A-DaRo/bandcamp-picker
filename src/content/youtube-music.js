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

  function readTrack() {
    return lib.trackItem('youtube', {
      url: location.href,
      artist: textOf('ytmusic-player-bar .byline a'),
      title: textOf('ytmusic-player-bar .title'),
      duration: lib.youtubeDurationFromTimeInfo(textOf('ytmusic-player-bar .time-info')),
    });
  }

  lib.mountTrackPanel(readTrack);
})(globalThis);
