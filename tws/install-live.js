#!/usr/bin/env node
/* Adds the live-stream module to your server.js. Safe to run twice.
   Run it from your project folder (the one that contains server.js):   node install-live.js   */
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = process.cwd(), srv = path.join(root, 'server.js');
const OLD_LINE = "require('./live-stream')(app, { db, admin, err, save, limited, isPaidLike, now, DATA, currentUser });";
const defined = (src, n) => new RegExp('(?:const|let|var|function)\\s+' + n + '\\b|[\\s,]' + n + '\\s*=(?!=)').test(src);
// Nathan's dashboard and the public folder are optional extras: only added if your server.js has them.
const lineFor = src => "require('./live-stream')(app, { db, admin, " + (defined(src, 'nathan') ? "nathan: (req, res, next) => nathan(req, res, next), " : '') + "err, save, limited, isPaidLike, now, DATA, currentUser" + (defined(src, 'PUB') ? ', PUB' : '') + ' });';
const fail = m => { console.error('\n  ' + m.split('\n').join('\n  ') + '\n'); process.exit(1); };

if (!fs.existsSync(srv)) fail('server.js was not found here. Open a terminal in the folder that contains server.js and run this again.');
for (const f of ['live-stream.js', 'public/live.html', 'public/live.js']) if (!fs.existsSync(path.join(root, f))) fail('Missing file: ' + f + '\nCopy all the live files into your project first (see LIVE-SETUP.txt).');

let s = fs.readFileSync(srv, 'utf8');
if (s.includes("require('./live-stream')")) {
  const idx = s.indexOf("require('./live-stream')"), at = s.slice(0, idx), want = lineFor(at);
  if (s.includes(want)) console.log('\n  server.js already has the live stream line. Nothing to change.\n');
  else if (s.includes(OLD_LINE) && want !== OLD_LINE) {
    fs.copyFileSync(srv, srv + '.before-nathan');
    const out = s.replace(OLD_LINE, want);
    try { new vm.Script(out, { filename: 'server.js' }); } catch (e) { fail('The edited server.js did not pass a syntax check, so it was NOT saved.\n' + e.message); }
    fs.writeFileSync(srv, out);
    console.log('\n  Updated the live stream line so Nathan\'s dashboard gets the members list (backup: server.js.before-nathan).');
  } else console.log('\n  server.js already has a live stream line (edited by hand), so I left it alone.\n  To add the members list to Nathan\'s dashboard, the line must pass:  nathan: (req, res, next) => nathan(req, res, next), PUB\n');
} else {
  const m = /^app\.get\('\/api\/admin\/orders'/m.exec(s);
  const LINE = lineFor(m ? s.slice(0, m.index) : s);
  if (!m) fail('Could not find the right place in server.js automatically.\nDo it by hand: paste this one line just above the line that starts with  app.get(\'/api/admin/orders\'\n\n' + LINE);
  const missing = ['db', 'admin', 'err', 'save', 'limited', 'isPaidLike', 'now', 'DATA', 'currentUser'].filter(n => !defined(s.slice(0, m.index), n));
  if (missing.length) fail('Your server.js does not define these before that place: ' + missing.join(', ') + '\nNothing was changed. Send me this message and I will adjust the line.');
  fs.copyFileSync(srv, srv + '.before-live');
  let out = s.slice(0, m.index) + '// ---- live stream (YouTube / Mux): see live-stream.js ----\n' + LINE + '\n\n' + s.slice(m.index);
  out = out.replace("'/about.html', ", m2 => (/'\/live\.html'/.test(out) ? m2 : "'/about.html', '/live.html', "));   // sitemap, if the list is there
  try { new vm.Script(out, { filename: 'server.js' }); } catch (e) { fail('The edited server.js did not pass a syntax check, so it was NOT saved.\n' + e.message); }
  fs.writeFileSync(srv, out);
  console.log('\n  Done. Added the live stream line to server.js (backup: server.js.before-live).');
}
if (/nathan:/.test(fs.readFileSync(srv, 'utf8')) && !fs.existsSync(path.join(root, 'public/nathan-live.js'))) console.log('  Note: copy public/nathan-live.js into your public folder too (it adds the members list to Nathan\'s dashboard).');
console.log('  Next: restart the server (Ctrl+C, then: node server.js), open /admin.html > Live sessions, and read LIVE-SETUP.txt.\n');
