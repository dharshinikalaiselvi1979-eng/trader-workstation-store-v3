'use strict';
require('./load-env');

// Try the emails without touching real customers.
//
//   node test-send.js --preview            writes every email into the "previews" folder (open the .html files in a browser)
//   node test-send.js you@example.com      sends every email, marked [TEST], to that address
//
// Remember: with DRY_RUN=true in .env nothing is really sent (it only prints). Set DRY_RUN=false to send for real.

const fs = require('fs');
const path = require('path');
const { render, NAMES } = require('./templates');
const { buildReminder } = require('./reminders');
const { sendMail } = require('./mailer');

const arg = process.argv[2];
if (!arg) {
  console.log('Usage:\n  node test-send.js --preview\n  node test-send.js you@example.com');
  process.exit(1);
}
const preview = arg === '--preview';
const to = preview ? 'alex@example.com' : arg;

const user = { name: 'Alex Sample', email: to };
const order = {
  id: 'TWS-1001',
  product: 'Trader WorkStation Indicator Pack',
  amount: '$99.00',
  cardBrand: 'Visa',
  cardLast4: '4242',
  date: 'Nov 30, 2026, 3:42 PM',
  customerId: '123456',
  receiptUrl: 'https://example.com/receipt',
  refundDate: 'Dec 3, 2026',
  isFirstOrder: true,
};
const extra = { time: 'Nov 30, 2026, 3:42 PM', device: 'Chrome on Windows', location: 'Chennai, India' };

const session = {
  id: 'sample',
  title: 'Live session with Nathan',
  startsAt: new Date(Date.now() + 2 * 3600 * 1000).toISOString(),
  joinUrl: 'https://example.com/live',
};
const tz = process.env.SESSION_TIMEZONE || 'UTC';

async function main() {
  const outDir = path.join(__dirname, 'previews');
  if (preview) fs.mkdirSync(outDir, { recursive: true });

  const emails = NAMES.map((name) => ({ name, ...render(name, { user, order, extra }) }));
  ['day', 'soon'].forEach((kind) => {
    const r = buildReminder(kind, session, user, tz);
    emails.push({ name: 'liveSession-' + kind, subject: r.subject, text: r.text }); // no html: plain text
  });

  for (const e of emails) {
    if (preview) {
      if (e.html) fs.writeFileSync(path.join(outDir, e.name + '.html'), e.html);
      fs.writeFileSync(path.join(outDir, e.name + '.txt'), `Subject: ${e.subject}\n\n${e.text}\n`);
      console.log('wrote previews/' + e.name);
    } else {
      await sendMail({ to, subject: '[TEST] ' + e.subject, html: e.html, text: e.text });
      console.log('sent ' + e.name);
    }
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
