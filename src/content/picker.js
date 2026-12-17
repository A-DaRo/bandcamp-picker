/*
 * Page integration for Bandcamp album and track pages. Adds a checkbox and a
 * Match button to each track row (album pages), a floating panel (album
 * pages), or buttons (track pages). Hand-off is one navigation to a
 * music-queue:// URL per click.
 * Nothing is stored and no request is made; state lives for this page only.
 */
(function (global) {
  'use strict';

  const lib = global.BandcampPicker;
  const handedOff = new Set(); // track URLs handed off during this page view

  const STYLE = [
    ':root {',
    '  --bp-bg: #ffffff; --bp-fg: #1c1c1c; --bp-muted: #5c5c5c;',
    '  --bp-accent: #0868c0; --bp-on-accent: #ffffff; --bp-border: #cfcfcf;',
    '}',
    '@media (prefers-color-scheme: dark) {',
    '  :root:not([data-theme="light"]) {',
    '    --bp-bg: #1e1f22; --bp-fg: #ececec; --bp-muted: #a8a8a8;',
    '    --bp-accent: #4aa3ff; --bp-on-accent: #0b0b0b; --bp-border: #3c3f44;',
    '  }',
    '}',
    '#bp-panel {',
    '  position: fixed; right: 16px; bottom: 16px; z-index: 2147483000;',
    '  display: flex; flex-direction: column; gap: 8px; box-sizing: border-box;',
    '  width: min(280px, calc(100vw - 32px)); padding: 12px;',
    '  background: var(--bp-bg); color: var(--bp-fg);',
    '  border: 1px solid var(--bp-border); border-radius: 6px;',
    '  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.18);',
    '  font: 13px/1.4 system-ui, sans-serif;',
    '}',
    '#bp-panel .bp-title { font-weight: 600; }',
    '#bp-panel .bp-count, .bp-status { color: var(--bp-muted); font-size: 12px; }',
    '.bp-actions { display: flex; flex-wrap: wrap; gap: 8px; }',
    '.bp-btn, #bp-panel button {',
    '  font: inherit; padding: 5px 10px; border-radius: 4px; cursor: pointer;',
    '  border: 1px solid var(--bp-accent); background: transparent; color: var(--bp-accent);',
    '}',
    '.bp-btn.bp-primary, #bp-panel button.bp-primary {',
    '  background: var(--bp-accent); color: var(--bp-on-accent);',
    '}',
    '.bp-btn:disabled, #bp-panel button:disabled { opacity: 0.5; cursor: default; }',
    '.bp-btn:focus-visible, #bp-panel button:focus-visible, .bp-check:focus-visible {',
    '  outline: 2px solid var(--bp-accent); outline-offset: 2px;',
    '}',
    '.bp-col { width: 28px; padding-left: 6px; vertical-align: middle; }',
    '.bp-check { width: 16px; height: 16px; margin: 0; cursor: pointer; accent-color: var(--bp-accent); }',
    '.bp-queued-label { display: none; margin-left: 8px; font-size: 11px; color: var(--bp-muted); }',
    'tr.bp-queued .bp-queued-label { display: inline; }',
    '.bp-track { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 8px 0; }',
    '.bp-match { margin-left: 8px; }',
  ].join('\n');

  function create(tag, props) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props || {})) {
      if (key === 'text') {
        node.textContent = value;
      } else if (key === 'className') {
        node.className = value;
      } else {
        node.setAttribute(key, value);
      }
    }
    return node;
  }

  function injectStyle() {
    if (document.getElementById('bp-style')) {
      return;
    }
    const style = create('style', { id: 'bp-style' });
    style.textContent = STYLE;
    (document.head || document.documentElement).appendChild(style);
  }

  // Opens a music-queue URL. The browser asks the user to confirm the
  // external application once per hand-off.
  function navigate(url) {
    window.location.href = url;
  }

  function handOff(items) {
    const url = lib.buildQueueUrl(items);
    for (const item of items) {
      handedOff.add(item.url);
    }
    navigate(url);
  }

  // Asks the host to find this track on the other services.
  function matchTrack(item) {
    navigate(lib.buildMatchUrl(item));
  }

  function plural(count) {
    return count === 1 ? '1 track' : count + ' tracks';
  }

  function initAlbum(data) {
    const items = lib.itemsFromTralbum(data, { pageUrl: location.href });
    if (items.length === 0) {
      return;
    }
    const byUrl = new Map(items.map((item) => [item.url, item]));
    const entries = [];
    for (const row of document.querySelectorAll('table#track_table tr.track_row_view')) {
      const link = row.querySelector('.title-col a[href]');
      const url = link ? lib.bandcampTrackUrl(link.getAttribute('href'), location.href) : null;
      const item = url ? byUrl.get(url) : undefined;
      if (!item) {
        continue;
      }
      const box = create('input', { type: 'checkbox', className: 'bp-check' });
      box.setAttribute('aria-label', 'Select ' + item.title + ' for the music queue');
      const cell = create('td', { className: 'bp-col' });
      cell.appendChild(box);
      row.insertBefore(cell, row.firstChild);
      const titleBox = row.querySelector('.title-col .title') || row.querySelector('.title-col');
      if (titleBox) {
        const matchButton = create('button', { type: 'button', className: 'bp-btn bp-match', text: 'Match' });
        matchButton.setAttribute('aria-label', 'Match ' + item.title + ' on other services');
        matchButton.addEventListener('click', () => matchTrack(item));
        titleBox.append(create('span', { className: 'bp-queued-label', text: 'queued' }), matchButton);
      }
      entries.push({ row, box, item });
    }

    const panel = create('div', {
      id: 'bp-panel',
      role: 'region',
      'aria-label': 'Bandcamp Picker: music queue',
    });
    const title = create('div', { className: 'bp-title', text: 'Music queue' });
    const count = create('div', { className: 'bp-count', 'aria-live': 'polite', text: '0 selected' });
    const status = create('div', { className: 'bp-status', role: 'status' });
    const actions = create('div', { className: 'bp-actions' });
    const addSelected = create('button', { type: 'button', className: 'bp-primary', text: 'Add selected' });
    const addAll = create('button', { type: 'button', text: 'Add album' });
    actions.append(addSelected, addAll);
    panel.append(title, count, actions, status);

    function refresh() {
      for (const entry of entries) {
        entry.row.classList.toggle('bp-queued', handedOff.has(entry.item.url));
      }
      const selected = entries.filter((entry) => entry.box.checked).length;
      count.textContent = selected + ' selected';
      addSelected.disabled = selected === 0;
    }

    function sent(list) {
      for (const entry of entries) {
        if (list.includes(entry.item)) {
          entry.box.checked = false;
        }
      }
      status.textContent = 'Handed ' + plural(list.length) + ' to the music queue. Confirm the prompt if Firefox asks.';
      refresh();
    }

    addSelected.addEventListener('click', () => {
      const picked = entries.filter((entry) => entry.box.checked).map((entry) => entry.item);
      if (picked.length > 0) {
        handOff(picked);
        sent(picked);
      }
    });
    addAll.addEventListener('click', () => {
      handOff(items);
      sent(items);
    });
    for (const entry of entries) {
      entry.box.addEventListener('change', refresh);
    }

    if (entries.length === 0) {
      addSelected.hidden = true;
    }
    document.body.appendChild(panel);
    refresh();
  }

  function initTrack(data) {
    const heading = document.querySelector('#name-section h2.trackTitle');
    if (!heading) {
      return;
    }
    const fromAlbum = document.querySelector('#name-section h3.albumTitle .fromAlbum');
    const items = lib.itemsFromTralbum(data, {
      pageUrl: location.href,
      albumTitle: fromAlbum ? fromAlbum.textContent : '',
    });
    if (items.length === 0) {
      return;
    }
    const button = create('button', { type: 'button', className: 'bp-btn bp-primary', text: 'Add to music queue' });
    const matchButton = create('button', { type: 'button', className: 'bp-btn bp-match', text: 'Match' });
    const status = create('span', { className: 'bp-status', role: 'status' });
    button.addEventListener('click', () => {
      handOff(items.slice(0, 1));
      status.textContent = 'Handed to the music queue. Confirm the prompt if Firefox asks.';
    });
    matchButton.addEventListener('click', () => {
      matchTrack(items[0]);
      status.textContent = 'Sent to the music queue for matching. Confirm the prompt if Firefox asks.';
    });
    const wrap = create('div', { className: 'bp-track' });
    wrap.append(button, matchButton, status);
    heading.insertAdjacentElement('afterend', wrap);
  }

  function main() {
    const script = document.querySelector('script[data-tralbum]');
    if (!script) {
      return;
    }
    let data;
    try {
      data = lib.parseTralbum(script.getAttribute('data-tralbum'));
    } catch (error) {
      return;
    }
    injectStyle();
    if (location.pathname.startsWith('/album/')) {
      initAlbum(data);
    } else if (location.pathname.startsWith('/track/')) {
      initTrack(data);
    }
  }

  main();
})(globalThis);
