'use strict';

// Loads the pure library files into a fresh sandbox, the same way the
// content scripts load them, and returns the BandcampPicker namespace.
// Results are normalised through JSON so that values created inside the
// sandbox compare equal to ordinary host-realm values in assertions.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const plain = (value) => (value === undefined ? value : JSON.parse(JSON.stringify(value)));

function loadLib() {
  const sandbox = vm.createContext({ TextEncoder, btoa, URL });
  for (const file of ['tralbum.js', 'sites.js', 'queue-url.js']) {
    const source = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', file), 'utf8');
    vm.runInContext(source, sandbox, { filename: file });
  }
  const raw = sandbox.BandcampPicker;
  const wrapped = {};
  for (const [name, fn] of Object.entries(raw)) {
    wrapped[name] = (...args) => plain(fn(...args));
  }
  return wrapped;
}

function readFixture(name) {
  return fs.readFileSync(path.join(__dirname, 'fixtures', name), 'utf8');
}

module.exports = { loadLib, readFixture };
