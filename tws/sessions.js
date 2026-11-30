'use strict';
// Tells the reminder system which live sessions exist and who is signed up for them.
//
// >>> Replace the body of getUpcomingSessions() so it reads from YOUR database / API,
//     the same place the "Live session members" panel in Nathan's dashboard gets its list. <<<
//
// It must return a list like this:
//   [{
//     id: 'session-2026-12-01',               // any unique text
//     title: 'Live session with Nathan',
//     startsAt: '2026-12-01T14:00:00Z',        // start time as ISO text (use Z or an offset like +05:30)
//     joinUrl: 'https://your-site/live',       // optional
//     timezone: 'Asia/Kolkata',                // optional, overrides SESSION_TIMEZONE for this session
//     members: [{ name: 'Alex', email: 'alex@example.com', timezone: 'America/New_York' }]  // timezone optional
//   }]
//
// Until you do that, it reads data/live-sessions.json (see data/live-sessions.example.json).

const fs = require('fs');
const path = require('path');

async function getUpcomingSessions() {
  const file = path.join(__dirname, 'data', 'live-sessions.json');
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    return [];
  }
}

module.exports = { getUpcomingSessions };
