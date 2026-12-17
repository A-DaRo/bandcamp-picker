/*
 * Floating panel for single-track pages (SoundCloud, YouTube Music). The
 * site script supplies readItem(), which reads the page at call time and
 * returns null when the page is not a track page, or { item } where item is
 * null when the track cannot be read. The panel exists only on track pages.
 * Unreadable tracks show a message and disabled buttons; an empty item is
 * never sent. Both buttons re-read the page when clicked.
 * Pure DOM: no network, nothing stored.
 */
(function (global) {
  'use strict';

  const lib = global.BandcampPicker;
  const PANEL_ID = 'bp-track-panel';
  const STYLE_ID = 'bp-track-style';
  const UNREADABLE = 'Could not read this track';

  const STYLE = [
    '#bp-track-panel {',
    '  --bp-bg: #ffffff; --bp-fg: #1c1c1c; --bp-muted: #5c5c5c;',
    '  --bp-accent: #0868c0; --bp-on-accent: #ffffff; --bp-border: #cfcfcf;',
    '  position: fixed; right: 16px; bottom: 16px; z-index: 2147483000;',
    '  display: flex; flex-direction: column; gap: 8px; box-sizing: border-box;',
    '  width: min(300px, calc(100vw - 32px)); padding: 12px;',
    '  background: var(--bp-bg); color: var(--bp-fg);',
    '  border: 1px solid var(--bp-border); border-radius: 6px;',
    '  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.18);',
    '  font: 13px/1.4 system-ui, sans-serif;',
    '}',
    '@media (prefers-color-scheme: dark) {',
    '  #bp-track-panel {',
    '    --bp-bg: #1e1f22; --bp-fg: #ececec; --bp-muted: #a8a8a8;',
    '    --bp-accent: #4aa3ff; --bp-on-accent: #0b0b0b; --bp-border: #3c3f44;',
    '  }',
    '}',
    '#bp-track-panel .bp-title { font-weight: 600; }',
    '#bp-track-panel .bp-summary { overflow-wrap: anywhere; }',
    '#bp-track-panel .bp-status { color: var(--bp-muted); font-size: 12px; min-height: 1em; }',
    '#bp-track-panel .bp-actions { display: flex; flex-wrap: wrap; gap: 8px; }',
    '#bp-track-panel button {',
    '  font: inherit; padding: 5px 10px; border-radius: 4px; cursor: pointer;',
    '  border: 1px solid var(--bp-accent); background: transparent; color: var(--bp-accent);',
    '}',
    '#bp-track-panel button.bp-primary { background: var(--bp-accent); color: var(--bp-on-accent); }',
    '#bp-track-panel button:disabled { opacity: 0.5; cursor: default; }',
    '#bp-track-panel button:focus-visible { outline: 2px solid var(--bp-accent); outline-offset: 2px; }',
  ].join('\n');

  function create(tag, props) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props || {})) {
      if (key === 'text') {
        node.textContent = value;
      } else {
        node.setAttribute(key, value);
      }
    }
    return node;
  }

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) {
      return;
    }
    const style = create('style', { id: STYLE_ID });
    style.textContent = STYLE;
    (document.head || document.documentElement).appendChild(style);
  }

  function readSafely(readItem) {
    try {
      return readItem() || null;
    } catch (error) {
      return null;
    }
  }

  function summaryOf(item) {
    return 'Match: ' + (item.artist ? item.artist + ' — ' : '') + item.title;
  }

  function mountTrackPanel(readItem) {
    let panel = null;
    let summary = null;
    let status = null;
    let addButton = null;
    let matchButton = null;
    let timer = 0;

    function build() {
      injectStyle();
      addButton = create('button', { type: 'button', className: 'bp-primary', text: 'Add to music queue' });
      matchButton = create('button', { type: 'button', text: 'Match' });
      summary = create('div', { className: 'bp-summary' });
      status = create('div', { className: 'bp-status', role: 'status' });
      const actions = create('div', { className: 'bp-actions' });
      actions.append(addButton, matchButton);
      const node = create('div', { id: PANEL_ID, role: 'region', 'aria-label': 'Music Picker' });
      node.append(create('div', { className: 'bp-title', text: 'Music Picker' }), summary, actions, status);
      addButton.addEventListener('click', () => send('add'));
      matchButton.addEventListener('click', () => send('match'));
      (document.body || document.documentElement).appendChild(node);
      return node;
    }

    function send(kind) {
      const page = readSafely(readItem);
      if (!page || !page.item) {
        status.textContent = UNREADABLE + '.';
        setEnabled(false);
        return;
      }
      const item = page.item;
      try {
        const url = kind === 'add' ? lib.buildQueueUrl([item]) : lib.buildMatchUrl(item);
        summary.textContent = summaryOf(item);
        status.textContent = (kind === 'add' ? 'Handed to' : 'Sent for matching to') +
          ' the music queue. Confirm the prompt if Firefox asks.';
        window.location.href = url;
      } catch (error) {
        status.textContent = 'This track cannot be sent: ' + error.message;
      }
    }

    function setEnabled(enabled) {
      addButton.disabled = !enabled;
      matchButton.disabled = !enabled;
    }

    function sync() {
      const page = readSafely(readItem);
      if (!page) {
        if (panel) {
          panel.remove();
          panel = null;
        }
        return;
      }
      if (!panel) {
        panel = build();
      }
      const item = page.item;
      const text = item ? summaryOf(item) : UNREADABLE;
      if (summary.textContent !== text) {
        summary.textContent = text;
      }
      setEnabled(Boolean(item));
    }

    function schedule() {
      clearTimeout(timer);
      timer = setTimeout(sync, 250);
    }

    // Single-page apps change the URL and the page without a reload, so the
    // page is checked after DOM changes, on history navigation, and on a
    // slow timer as a fallback.
    new MutationObserver(schedule).observe(document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    window.addEventListener('popstate', schedule);
    setInterval(sync, 2000);
    sync();
  }

  global.BandcampPicker = Object.assign({}, global.BandcampPicker, { mountTrackPanel });
})(globalThis);
