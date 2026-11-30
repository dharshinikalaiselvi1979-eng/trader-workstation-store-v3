'use strict';
// Tells the reminder system which live sessions exist and who is signed up for them.
// Reads directly from TWS database (store.json), matching the "Live session members" panel.

const fs = require('fs');
const path = require('path');

let dbProvider = null;

function setDbProvider(fn) {
  dbProvider = fn;
}

async function getUpcomingSessions() {
  let db = null;
  if (typeof dbProvider === 'function') {
    try { db = dbProvider(); } catch (e) {}
  }
  if (!db) {
    const storePath = path.join(__dirname, '..', 'data', 'store.json');
    if (fs.existsSync(storePath)) {
      try {
        db = JSON.parse(fs.readFileSync(storePath, 'utf8'));
      } catch (e) {
        console.error('[sessions] error reading store.json:', e.message);
      }
    }
  }
  if (!db) {
    const file = path.join(__dirname, 'data', 'live-sessions.json');
    try {
      return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (e) {
      return [];
    }
  }

  const rawMembers = (db.inbox || []).filter(m => m && m.kind === 'live' && m.email);
  const sStart = x => x.start || x.startsAt || '';
  const now = new Date();

  // Active / upcoming scheduled sessions
  const sessions = (db.sessions || [])
    .filter(x => !x.cancelled && sStart(x))
    .map(x => {
      const id = String(x.id);
      const members = rawMembers
        .filter(m => String(m.sessionId) === id)
        .map(m => ({
          name: m.name || '',
          email: m.email,
          timezone: m.tz || m.timezone || x.tz || undefined
        }));

      return {
        id,
        title: x.title || 'Live session with Nathan',
        startsAt: new Date(sStart(x)).toISOString(),
        joinUrl: process.env.LIVE_JOIN_URL || (process.env.BASE_URL ? `${process.env.BASE_URL.replace(/\/$/, '')}/live.html` : 'http://localhost:3000/live.html'),
        timezone: x.tz || process.env.SESSION_TIMEZONE || 'Asia/Kolkata',
        members
      };
    });

  return sessions;
}

module.exports = { getUpcomingSessions, setDbProvider };
