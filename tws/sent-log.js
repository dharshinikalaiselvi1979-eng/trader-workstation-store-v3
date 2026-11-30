'use strict';
// Remembers which emails were already sent so nobody gets the same email twice.
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, 'data');
const FILE = path.join(DIR, 'sent-log.json');
let cache = null;

function load() {
  if (cache) return cache;
  try {
    cache = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } catch (e) {
    cache = {};
  }
  return cache;
}

function hasSent(key) {
  return Boolean(load()[key]);
}

function markSent(key) {
  const log = load();
  log[key] = new Date().toISOString();
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(log, null, 2));
}

module.exports = { hasSent, markSent };
