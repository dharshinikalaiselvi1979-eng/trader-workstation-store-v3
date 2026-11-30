(function () {
  var root = document.getElementById('root'), docEl = document.documentElement, tok = null, data = null, tab = 'overview', drawer = null, filter = 'all', q = '', timer = null, updated = null, focusDrawer = false, toastT = null;
  try { tok = sessionStorage.getItem('twsNathan'); } catch (e) {}
  function h(tag, props) {
    var el = document.createElement(tag);
    for (var k in (props || {})) { var v = props[k]; if (k === 'text') el.textContent = v; else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v); else if (v !== null && v !== undefined && v !== false) el.setAttribute(k, v); }
    var add = function (c) { if (c === null || c === undefined || c === false) return; if (Array.isArray(c)) c.forEach(add); else el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); };
    for (var i = 2; i < arguments.length; i++) add(arguments[i]);
    return el;
  }
  var cents = function (n) { return '$' + (n / 100).toFixed(2); };
  var fdate = function (d) { return d ? new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : ''; };
  var fday = function (d) { return d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };
  var ICON = {
    sun: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/></svg>',
    moon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7z"/></svg>',
    logo: '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 20L12 4L21 20H16L12 12L8 20H3Z" fill="#3b82f6"/></svg>'
  };
  var svg = function (s) { var d = document.createElement('span'); d.innerHTML = s; return d.firstChild; };
  var STAGE = { awaiting_id: 'Waiting for ID', pending: 'Needs verification', verified: 'Verified · send pack', sent: 'Pack sent', downloaded: 'Downloaded', rejected: 'Sent back', revoked: 'Revoked', refunded: 'Refunded', standard: 'Standard product' };
  var chip = function (s) { return h('span', { class: 'chip ' + s, text: STAGE[s] || s }); };
  var names = function (o) { return o.items.map(function (i) { return i.name + (i.quantity > 1 ? ' ×' + i.quantity : ''); }).join(', '); };
  var who = function (o) { return o.name ? o.name + ' · ' + o.email : o.email; };

  function api(url, body) {
    var o = { headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' } }; if (body) { o.method = 'POST'; o.body = JSON.stringify(body); }
    return fetch(url, o).then(function (r) { if (r.status === 401) { var e = new Error('401'); e.auth = true; throw e; } return r; });
  }
  var json = function (url, body) { return api(url, body).then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || 'Something went wrong'); return d; }); }); };
  function toast(t) { var old = document.querySelector('.nd-toast'); if (old) old.remove(); clearTimeout(toastT); var el = h('div', { class: 'nd-toast', role: 'status', text: t }); document.body.appendChild(el); toastT = setTimeout(function () { el.remove(); }, 3200); }
  function copy(text, msg) {
    var done = function () { toast(msg || 'Copied'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { toast('Could not copy'); });
    else { var t = h('textarea', { style: 'position:fixed;opacity:0' }); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('Could not copy'); } t.remove(); }
  }

  function themeSwitch() {
    var cur = docEl.dataset.theme === 'simple' ? 'simple' : 'fancy';
    var sw = h('div', { class: 'theme-switcher', role: 'group', 'aria-label': 'Day or night theme' }, [['simple', 'Day', ICON.sun], ['fancy', 'Night', ICON.moon]].map(function (t) {
      return h('button', { type: 'button', class: 'theme-btn ico' + (t[0] === cur ? ' active' : ''), 'data-theme': t[0], 'aria-label': t[1] + ' theme', 'aria-pressed': String(t[0] === cur), onclick: function () {
        docEl.dataset.theme = t[0]; try { localStorage.setItem('tws_theme', t[0]); } catch (e) {}
        sw.querySelectorAll('.theme-btn').forEach(function (x) { var on = x.dataset.theme === t[0]; x.classList.toggle('active', on); x.setAttribute('aria-pressed', String(on)); }); } }, svg(t[2]), h('span', { class: 'tl', text: t[1] }));
    }));
    return sw;
  }

  function login(msg) {
    clearTimeout(timer); root.textContent = '';
    var inp = h('input', { type: 'password', id: 'ntok', autocomplete: 'current-password', 'aria-label': 'Access token' }), m = h('p', { class: 'msg', role: 'alert', text: msg || '' });
    root.appendChild(h('div', { class: 'nd nd-login' }, h('div', { style: 'position:fixed;top:16px;right:16px' }, themeSwitch()),
      h('form', { onsubmit: function (e) { e.preventDefault(); tok = inp.value.trim(); try { sessionStorage.setItem('twsNathan', tok); } catch (x) {} start(); } },
        h('div', { class: 'nd-brand', style: 'margin-bottom:6px' }, svg(ICON.logo), h('div', {}, "Nathan's Dashboard", h('small', { text: 'Trader WorkStation' }))),
        h('label', { for: 'ntok', text: 'Access token' }), inp, h('p', { style: 'margin-top:16px' }, h('button', { class: 'nd-btn', type: 'submit', text: 'Sign in' })), m,
        h('p', { class: 'note', style: 'margin-top:12px', text: 'Private page for Nathan. Ask the site owner for your access token.' }))));
    inp.focus();
  }
  function start() {
    json('/api/nathan/data').then(function (d) { data = d; updated = new Date(); render(); schedule(); }).catch(function (e) {
      if (e.auth) { try { sessionStorage.removeItem('twsNathan'); } catch (x) {} login(tok ? 'That token is not right. Please check it and try again.' : ''); } else login(e.message);
    });
  }
  function load(render_) { return json('/api/nathan/data').then(function (d) { data = d; updated = new Date(); if (render_) render(); }).catch(function (e) { if (e.auth) { login('Your session ended. Please sign in again.'); } }); }
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(function () {
      var ae = document.activeElement, typing = ae && /^(INPUT|TEXTAREA)$/.test(ae.tagName);
      load(!drawer && !typing).then(schedule);
    }, 15000);
  }

  var order = function (id) { return data.orders.filter(function (o) { return o.id === id; })[0]; };
  function act(o, action) {
    var note = '';
    if (action === 'reject') { note = prompt('What should the customer fix? They will see this message.'); if (note === null) return; }
    if (action === 'revoke') { if (!confirm('Remove access for ' + o.email + '? They will no longer be able to download.')) return; note = prompt('Optional note (kept in the history):') || ''; }
    json('/api/nathan/licenses', { id: o.id, action: action, note: note }).then(function () {
      toast({ approve: 'Verified. The pack email is on its way.', reject: 'Sent back to the customer.', revoke: 'Access removed.', reactivate: 'Re-activated.', resend: 'Pack email queued.' }[action] || 'Done');
      return load(true).then(function () { setTimeout(function () { load(!drawerTyping()); }, 3000); });
    }).catch(function (e) { toast(e.message); });
  }
  var drawerTyping = function () { var a = document.activeElement; return a && /^(INPUT|TEXTAREA)$/.test(a.tagName); };
  function btn(text, cls, fn) { return h('button', { type: 'button', class: 'nd-btn ' + (cls || '') + ' sm', text: text, onclick: function (e) { e.stopPropagation(); fn(e); } }); }
  function actions(o) {
    var L = o.ts, b = []; if (!L || o.order_status === 'refunded') return b;
    if (L.status === 'pending') b.push(btn('Verify', 'ok', function () { act(o, 'approve'); }), btn('Send back', 'ghost', function () { act(o, 'reject'); }));
    if (L.status === 'active') b.push(btn(L.pack_sent_at ? 'Resend pack' : 'Send pack', 'ghost', function () { act(o, 'resend'); }), btn('Revoke', 'bad', function () { act(o, 'revoke'); }));
    if (L.status === 'revoked') b.push(btn('Re-activate', 'ghost', function () { act(o, 'reactivate'); }));
    return b;
  }
  function tracker(o) {
    var L = o.ts; if (!L) return h('p', { class: 'note', text: 'Standard product: there is no Customer ID step for this order.' });
    var rows = [['Order placed', o.placed_at], ['Customer ID entered', L.submitted_at], ['Verified', L.verified_at], ['Pack sent', L.pack_sent_at], ['Downloaded', L.downloaded_at], ['Review (optional)', o.reviewed ? 'done' : null]], first = -1;
    rows.forEach(function (r, i) { if (!r[1] && first < 0) first = i; });
    return h('ol', { class: 'steps', 'aria-label': 'Order progress' }, rows.map(function (r, i) {
      var done = !!r[1], now = i === first;
      return h('li', { class: done ? 'done' : now ? 'now' : '', 'aria-current': now ? 'step' : null }, h('span', { class: 'dot', text: done ? '✓' : String(i + 1) }), h('span', { text: r[0] }), done ? h('span', { class: 'when', text: i === 5 ? 'Reviewed' : fdate(r[1]) }) : null);
    }));
  }
  function notesBox(kind, ref, title) {
    var key = kind === 'customer' ? String(ref).toLowerCase() : String(ref), list = data.notes.filter(function (n) { return n.kind === kind && n.ref === key; });
    var ta = h('textarea', { rows: 3, maxlength: 1000, placeholder: 'Write a private note (only you and the site owner can see it)', 'aria-label': title });
    var box = h('div', { class: 'nd-notes' }, h('h3', { style: 'font-size:1rem;margin:18px 0 6px', text: title + ' (' + list.length + ')' }),
      list.map(function (n) { return h('div', { class: 'n' }, n.text, h('small', {}, h('span', { text: n.by + ' · ' + fdate(n.at) }), h('button', { type: 'button', class: 'nd-btn bad sm', text: 'Delete', onclick: function () { if (confirm('Delete this note?')) json('/api/nathan/notes', { action: 'delete', id: n.id }).then(function () { return load(true); }).catch(function (e) { toast(e.message); }); } }))); }),
      ta, h('p', { style: 'margin-top:8px' }, h('button', { type: 'button', class: 'nd-btn', text: 'Save note', onclick: function () {
        json('/api/nathan/notes', { kind: kind, ref: ref, text: ta.value }).then(function () { toast('Note saved'); return load(true); }).catch(function (e) { toast(e.message); }); } })));
    return box;
  }

  function orderDrawer(o) {
    var L = o.ts;
    return [h('div', { class: 'nd-dh' }, h('div', {}, h('h2', { text: 'Order #' + o.id }), h('div', { style: 'margin-top:6px' }, chip(o.stage))), closeBtn()),
      h('dl', { class: 'nd-kv' }, h('dt', { text: 'Customer' }), h('dd', {}, o.name || '', o.name ? h('br') : null, o.email, ' ', h('button', { type: 'button', class: 'nd-btn ghost sm', text: 'All orders', onclick: function () { openDrawer('customer', o.email.toLowerCase()); } })),
        h('dt', { text: 'Bought' }), h('dd', { text: names(o) }), h('dt', { text: 'Paid' }), h('dd', { text: cents(o.amount) + ' · ' + fdate(o.placed_at) }),
        L ? [h('dt', { text: 'Customer ID' }), h('dd', {}, L.id ? [h('span', { class: 'mono', text: L.id }), ' ', h('button', { type: 'button', class: 'nd-btn ghost sm', text: 'Copy', onclick: function () { copy(L.id, 'Customer ID copied'); } })] : h('span', { class: 'note', text: 'Not sent yet' })),
          h('dt', { text: 'Files go to' }), h('dd', { text: L.delivery_email || o.email })] : null),
      h('div', { class: 'nd-row' }, actions(o)),
      L && L.pack_error && L.status === 'active' ? h('p', { class: 'warn', style: 'margin-top:10px', text: 'Pack email problem: ' + L.pack_error }) : null,
      L && L.status === 'rejected' && L.note ? h('p', { class: 'note', style: 'margin-top:10px', text: 'Message sent to customer: ' + L.note }) : null,
      h('h2', { text: 'Progress' }), tracker(o),
      L && L.history.length ? [h('h2', { text: 'History' }), h('ul', { class: 'nd-hist' }, L.history.slice().reverse().map(function (e) { return h('li', {}, h('b', { text: e.what }), ' · ' + fdate(e.at)); }))] : null,
      notesBox('order', o.id, 'Notes on this order'), notesBox('customer', o.email, 'Notes on this customer')];
  }
  function customerDrawer(email) {
    var c = data.customers.filter(function (x) { return x.email === email; })[0]; if (!c) return [closeBtn()];
    var os = data.orders.filter(function (o) { return o.email.toLowerCase() === email; });
    return [h('div', { class: 'nd-dh' }, h('div', {}, h('h2', { text: c.name || c.email }), h('div', { class: 'note', text: c.name ? c.email : '' })), closeBtn()),
      h('dl', { class: 'nd-kv' }, h('dt', { text: 'Orders' }), h('dd', { text: String(c.orders) }), h('dt', { text: 'Total spent' }), h('dd', { text: cents(c.spent) }), h('dt', { text: 'Bought' }), h('dd', { text: c.products.join(', ') }),
        h('dt', { text: 'Customer IDs' }), h('dd', {}, c.customer_ids.length ? c.customer_ids.map(function (i) { return h('span', { class: 'mono', style: 'margin-right:10px', text: i }); }) : h('span', { class: 'note', text: 'None yet' }))),
      notesBox('customer', email, 'Notes on this customer'),
      h('h2', { text: 'Their orders and trackers' }),
      os.map(function (o) { return h('div', { class: 'nd-panel', style: 'margin-bottom:14px' }, h('h3', {}, h('span', { text: '#' + o.id + ' · ' + names(o) }), chip(o.stage)), h('div', { class: 'note', style: 'margin-bottom:4px', text: cents(o.amount) + ' · ' + fdate(o.placed_at) }),
        tracker(o), h('div', { class: 'nd-row', style: 'margin-top:10px' }, actions(o), btn('Open order', 'ghost', function () { openDrawer('order', o.id); }))); })];
  }
  function productDrawer(id) {
    var p = data.products.filter(function (x) { return x.id === id; })[0]; if (!p) return [closeBtn()];
    return [h('div', { class: 'nd-dh' }, h('div', {}, h('h2', { text: p.name }), h('div', { class: 'note', text: p.indicator ? 'Indicator: asks for a Customer ID' : 'Standard product' })), closeBtn()),
      h('dl', { class: 'nd-kv' }, h('dt', { text: 'Price' }), h('dd', { text: '$' + p.price }), h('dt', { text: 'Sold' }), h('dd', { text: String(p.sold) }), h('dt', { text: 'Buyers' }), h('dd', { text: String(p.buyers) }), h('dt', { text: 'Last sold' }), h('dd', { text: p.last_sold ? fdate(p.last_sold) : 'Never' })),
      notesBox('product', p.id, 'Notes on this product'),
      h('h2', { text: 'Who bought it' }),
      data.orders.filter(function (o) { return o.order_status !== 'refunded' && o.items.some(function (i) { return i.id === p.id; }); }).slice(0, 30).map(function (o) { return h('div', { class: 'nd-item' }, h('div', {}, h('div', { class: 't', text: who(o) }), h('div', { class: 's', text: '#' + o.id + ' · ' + fdate(o.placed_at) })), chip(o.stage)); })];
  }
  function closeBtn() { return h('button', { type: 'button', class: 'nd-btn ghost', id: 'ndClose', text: 'Close', onclick: closeDrawer }); }
  function openDrawer(type, ref) { drawer = { type: type, ref: ref }; focusDrawer = true; render(); }
  function closeDrawer() { drawer = null; render(); }

  // ---------- views ----------
  function overview() {
    var s = data.summary, m = h('div');
    m.appendChild(h('h1', { text: 'Overview' })); m.appendChild(h('p', { class: 'sub', text: 'What was bought, who is waiting on you, and where every order stands.' }));
    var cards = [['Paid orders', s.orders], ['Revenue', cents(s.revenue)], ['This week', cents(s.week)], ['Today', cents(s.today)], ['Waiting for Customer ID', s.awaiting_id], ['Needs verification', s.to_verify, s.to_verify > 0], ['Verified, pack not sent', s.verified, s.verified > 0], ['Pack sent', s.sent], ['Downloaded', s.downloaded], ['Reviews', s.reviews ? s.rating.toFixed(1) + ' ★ (' + s.reviews + ')' : 'None yet']];
    m.appendChild(h('div', { class: 'nd-cards' }, cards.map(function (c) { return h('div', { class: 'nd-card' + (c[2] ? ' hot' : '') }, h('div', { class: 'k', text: c[0] }), h('div', { class: 'v', text: String(c[1]) })); })));
    var sw = h('input', { type: 'checkbox', role: 'switch', id: 'autoV', 'aria-label': 'Auto-verify new Customer IDs', onchange: function (e) {
      var on = e.target.checked; if (on && !confirm('Turn Auto-verify ON?\n\nEvery new Customer ID will be verified and the pack emailed at once. The site cannot check that an ID belongs to the buyer, so a wrong ID would still be licensed.')) { e.target.checked = false; return; }
      json('/api/nathan/settings', { autoVerify: on }).then(function () { data.settings.autoVerify = on; toast(on ? 'Auto-verify is ON' : 'Auto-verify is OFF'); }).catch(function (er) { e.target.checked = !on; toast(er.message); }); } });
    sw.checked = !!data.settings.autoVerify;
    m.appendChild(h('div', { class: 'nd-panel', style: 'margin-top:16px' }, h('div', { class: 'nd-switch' }, h('label', {}, sw, h('span', { class: 'tr' })), h('div', {}, h('strong', { text: 'Auto-verify new Customer IDs' }), h('div', { class: 'note', text: 'Off (recommended): you click Verify on each order. On: every ID is verified and the pack emailed straight away, and you still get an email for each one.' })))));
    var toV = data.orders.filter(function (o) { return o.stage === 'pending'; }), noPack = data.orders.filter(function (o) { return o.stage === 'verified'; }), wait = data.orders.filter(function (o) { return o.stage === 'awaiting_id' || o.stage === 'rejected'; });
    var row = function (o, extra, btns) { return h('div', { class: 'nd-item' }, h('div', {}, h('div', { class: 't', text: '#' + o.id + ' · ' + who(o) }), h('div', { class: 's', text: extra })), h('div', { class: 'nd-row' }, btns, btn('Open', 'ghost', function () { openDrawer('order', o.id); }))); };
    m.appendChild(h('h2', { text: 'Needs your action' }));
    m.appendChild(h('div', { class: 'nd-grid2' },
      h('div', { class: 'nd-panel' }, h('h3', { text: 'Customer IDs to verify (' + toV.length + ')' }), toV.length ? toV.map(function (o) { return row(o, 'ID ' + o.ts.id + ' · ' + names(o) + ' · sent ' + fdate(o.ts.submitted_at), [btn('Verify', 'ok', function () { act(o, 'approve'); }), btn('Send back', 'ghost', function () { act(o, 'reject'); })]); }) : h('div', { class: 'nd-empty', text: 'Nothing waiting. All caught up.' })),
      h('div', { class: 'nd-panel' }, h('h3', { text: 'Verified, pack not sent (' + noPack.length + ')' }), noPack.length ? noPack.map(function (o) { return row(o, o.ts.pack_error || 'Pack not sent yet', [btn('Send pack', 'ghost', function () { act(o, 'resend'); })]); }) : h('div', { class: 'nd-empty', text: 'Every verified order has its pack.' })),
      h('div', { class: 'nd-panel' }, h('h3', { text: 'Waiting for the customer (' + wait.length + ')' }), wait.length ? wait.slice(0, 8).map(function (o) { return row(o, names(o) + ' · paid ' + fdate(o.placed_at), []); }) : h('div', { class: 'nd-empty', text: 'No one is waiting to send an ID.' })),
      h('div', { class: 'nd-panel' }, h('h3', { text: 'Recent activity' }), data.activity.length ? data.activity.slice(0, 8).map(function (a) { return h('div', { class: 'nd-item' }, h('div', {}, h('div', { class: 't', text: a.what }), h('div', { class: 's', text: '#' + a.order + ' · ' + a.email + ' · ' + fdate(a.at) }))); }) : h('div', { class: 'nd-empty', text: 'No activity yet.' }))));
    return m;
  }
  function ordersView() {
    var m = h('div'); m.appendChild(h('h1', { text: 'Orders' })); m.appendChild(h('p', { class: 'sub', text: 'Every order with its Customer ID. Click a row to see the tracker, history and notes.' }));
    var F = [['all', 'All'], ['verify', 'Needs verification'], ['wait', 'Waiting for ID'], ['done', 'Verified or sent'], ['standard', 'Standard products']];
    var inRows = function (o) { var s = o.stage; return filter === 'all' || (filter === 'verify' && s === 'pending') || (filter === 'wait' && (s === 'awaiting_id' || s === 'rejected')) || (filter === 'done' && (s === 'verified' || s === 'sent' || s === 'downloaded')) || (filter === 'standard' && s === 'standard'); };
    var search = h('input', { type: 'search', class: 'form-input grow', value: q, placeholder: 'Search email, name, order # or Customer ID', 'aria-label': 'Search orders', oninput: function (e) { q = e.target.value; fill(); } }), body = h('tbody');
    m.appendChild(h('div', { class: 'nd-tools' }, search, h('div', { class: 'nd-chips' }, F.map(function (f) { return h('button', { type: 'button', class: 'nd-fc', 'aria-pressed': String(filter === f[0]), text: f[1], onclick: function () { filter = f[0]; render(); } }); }))));
    function fill() {
      var t = q.trim().toLowerCase(); body.textContent = '';
      var rows = data.orders.filter(function (o) { return inRows(o) && (!t || (o.email + ' ' + o.name + ' ' + o.id + ' ' + (o.ts ? o.ts.id : '') + ' ' + names(o)).toLowerCase().indexOf(t) > -1); });
      if (!rows.length) body.appendChild(h('tr', {}, h('td', { colspan: '7', class: 'nd-empty', text: 'No orders match.' })));
      rows.forEach(function (o) { body.appendChild(h('tr', { class: 'click', tabindex: '0', onclick: function () { openDrawer('order', o.id); }, onkeydown: function (e) { if (e.key === 'Enter') openDrawer('order', o.id); } },
        h('td', { text: '#' + o.id }), h('td', { text: fday(o.placed_at) }), h('td', { text: who(o) }), h('td', { text: names(o) }), h('td', {}, o.ts && o.ts.id ? h('span', { class: 'mono', text: o.ts.id }) : h('span', { class: 'note', text: o.indicator ? 'Not sent' : '–' })), h('td', {}, chip(o.stage)), h('td', {}, h('div', { class: 'nd-row' }, actions(o))))); });
    }
    m.appendChild(h('div', { class: 'nd-tw' }, h('table', {}, h('thead', {}, h('tr', {}, ['Order', 'Date', 'Customer', 'Bought', 'Customer ID', 'Stage', ''].map(function (x) { return h('th', { text: x }); }))), body))); fill();
    return m;
  }
  function customersView() {
    var m = h('div'); m.appendChild(h('h1', { text: 'Customers' })); m.appendChild(h('p', { class: 'sub', text: 'Everyone who bought, grouped by email. Open a customer to see all their orders and trackers.' }));
    var search = h('input', { type: 'search', class: 'form-input grow', value: q, placeholder: 'Search by name, email or product', 'aria-label': 'Search customers', oninput: function (e) { q = e.target.value; fill(); } }), body = h('tbody');
    m.appendChild(h('div', { class: 'nd-tools' }, search));
    function fill() {
      var t = q.trim().toLowerCase(); body.textContent = '';
      var rows = data.customers.filter(function (c) { return !t || (c.email + ' ' + c.name + ' ' + c.products.join(' ')).toLowerCase().indexOf(t) > -1; });
      if (!rows.length) body.appendChild(h('tr', {}, h('td', { colspan: '6', class: 'nd-empty', text: 'No customers yet.' })));
      rows.forEach(function (c) { body.appendChild(h('tr', { class: 'click', tabindex: '0', onclick: function () { openDrawer('customer', c.email); }, onkeydown: function (e) { if (e.key === 'Enter') openDrawer('customer', c.email); } },
        h('td', {}, c.name ? [h('strong', { text: c.name }), h('br'), c.email] : c.email), h('td', { text: String(c.orders) }), h('td', { text: cents(c.spent) }), h('td', { text: c.products.join(', ') }), h('td', {}, c.customer_ids.map(function (i) { return h('span', { class: 'mono', style: 'margin-right:8px', text: i }); })), h('td', { text: fday(c.last_at) }))); });
    }
    m.appendChild(h('div', { class: 'nd-tw' }, h('table', {}, h('thead', {}, h('tr', {}, ['Customer', 'Orders', 'Spent', 'Bought', 'Customer IDs', 'Last order'].map(function (x) { return h('th', { text: x }); }))), body))); fill();
    return m;
  }
  function responsesView() {
    var m = h('div'), subs = data.orders.filter(function (o) { return o.ts && (o.ts.id || o.ts.submitted_at); }).sort(function (a, b) { return (b.ts.submitted_at || '').localeCompare(a.ts.submitted_at || ''); }), ok = data.orders.filter(function (o) { return o.ts && o.ts.status === 'active'; });
    m.appendChild(h('h1', { text: 'Activate responses' })); m.appendChild(h('p', { class: 'sub', text: 'Every Customer ID that customers sent from the Activate page.' }));
    m.appendChild(h('div', { class: 'nd-tools' },
      h('button', { type: 'button', class: 'nd-btn', text: 'Download verified IDs (CSV)', onclick: function () { api('/api/nathan/verified-ids.csv').then(function (r) { return r.blob(); }).then(function (b) { var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'verified-customer-ids.csv'; a.click(); }); } }),
      h('button', { type: 'button', class: 'nd-btn ghost', text: 'Copy verified IDs', onclick: function () { if (!ok.length) return toast('No verified IDs yet'); copy(ok.map(function (o) { return o.ts.id; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).join('\n'), ok.length + ' verified IDs copied'); } }),
      h('span', { class: 'note', text: subs.length + ' responses · ' + ok.length + ' verified' })));
    var body = h('tbody');
    if (!subs.length) body.appendChild(h('tr', {}, h('td', { colspan: '8', class: 'nd-empty', text: 'No Customer IDs have been sent yet.' })));
    subs.forEach(function (o) { var L = o.ts; body.appendChild(h('tr', { class: 'click', tabindex: '0', onclick: function () { openDrawer('order', o.id); }, onkeydown: function (e) { if (e.key === 'Enter') openDrawer('order', o.id); } },
      h('td', { text: fdate(L.submitted_at) }), h('td', { text: '#' + o.id }), h('td', { text: who(o) }), h('td', {}, L.id ? [h('span', { class: 'mono', text: L.id }), ' ', btn('Copy', 'ghost', function () { copy(L.id, 'Customer ID copied'); })] : ''), h('td', { text: L.delivery_email || o.email }), h('td', { text: L.edits ? 'Corrected ' + L.edits + '×' : '–' }), h('td', {}, chip(o.stage)), h('td', {}, h('div', { class: 'nd-row' }, actions(o))))); });
    m.appendChild(h('div', { class: 'nd-tw' }, h('table', {}, h('thead', {}, h('tr', {}, ['Sent', 'Order', 'Customer', 'Customer ID', 'Files to', 'Edits', 'Stage', ''].map(function (x) { return h('th', { text: x }); }))), body)));
    return m;
  }
  function productsView() {
    var m = h('div'); m.appendChild(h('h1', { text: 'Products' })); m.appendChild(h('p', { class: 'sub', text: 'What sells, who bought it, and your notes on each product.' }));
    var body = h('tbody');
    data.products.forEach(function (p) { var n = data.notes.filter(function (x) { return x.kind === 'product' && x.ref === p.id; }).length;
      body.appendChild(h('tr', { class: 'click', tabindex: '0', onclick: function () { openDrawer('product', p.id); }, onkeydown: function (e) { if (e.key === 'Enter') openDrawer('product', p.id); } },
        h('td', {}, h('strong', { text: p.name }), p.indicator ? h('div', { class: 'note', text: 'Indicator · asks for Customer ID' }) : null), h('td', { text: '$' + p.price }), h('td', { text: String(p.sold) }), h('td', { text: String(p.buyers) }), h('td', { text: cents(p.value * 100) }), h('td', { text: p.last_sold ? fday(p.last_sold) : '–' }), h('td', {}, btn('Notes (' + n + ')', 'ghost', function () { openDrawer('product', p.id); })))); });
    m.appendChild(h('div', { class: 'nd-tw' }, h('table', {}, h('thead', {}, h('tr', {}, ['Product', 'Price', 'Sold', 'Buyers', 'Sales (list price)', 'Last sold', ''].map(function (x) { return h('th', { text: x }); }))), body)));
    return m;
  }
  function reviewsView() {
    var m = h('div'), s = data.summary; m.appendChild(h('h1', { text: 'Reviews' })); m.appendChild(h('p', { class: 'sub', text: 'Written by paying customers. Hidden reviews do not show on the website.' }));
    m.appendChild(h('div', { class: 'nd-cards', style: 'margin-bottom:18px' }, h('div', { class: 'nd-card' }, h('div', { class: 'k', text: 'Average rating' }), h('div', { class: 'v', text: s.reviews ? s.rating.toFixed(1) + ' ★' : '–' })), h('div', { class: 'nd-card' }, h('div', { class: 'k', text: 'Reviews shown' }), h('div', { class: 'v', text: String(s.reviews) }))));
    if (!data.reviews.length) m.appendChild(h('div', { class: 'nd-empty', text: 'No reviews yet. They appear here after customers rate their purchase.' }));
    data.reviews.forEach(function (r) { m.appendChild(h('div', { class: 'nd-panel', style: 'margin-bottom:12px;' + (r.hidden ? 'opacity:.55' : '') }, h('div', { class: 'nd-item', style: 'border:0;padding-top:0' }, h('div', {}, h('strong', { text: r.name }), ' ', h('span', { class: 'nd-stars', 'aria-label': r.rating + ' out of 5', text: '★★★★★'.slice(0, r.rating) + '☆☆☆☆☆'.slice(0, 5 - r.rating) }), h('div', { class: 's note', text: fday(r.created_at) + (r.product ? ' · ' + r.product : '') + (r.hidden ? ' · Hidden' : '') })),
      btn(r.hidden ? 'Show' : 'Hide', 'ghost', function () { json('/api/nathan/reviews', { id: r.id, action: r.hidden ? 'show' : 'hide' }).then(function () { return load(true); }).catch(function (e) { toast(e.message); }); })), r.text ? h('p', { text: r.text }) : null)); });
    return m;
  }

  var TABS = [['overview', 'Overview'], ['orders', 'Orders'], ['customers', 'Customers'], ['responses', 'Activate responses'], ['products', 'Products'], ['reviews', 'Reviews']];
  function render() {
    var s = data.summary, sy = window.scrollY; root.textContent = '';
    // TO-DO 5: tab title shows pending count
    var pending = s.to_verify || 0;
    document.title = (pending ? '(' + pending + ') ' : '') + "Nathan's Dashboard | Trader WorkStation";
    var views = { overview: overview, orders: ordersView, customers: customersView, responses: responsesView, products: productsView, reviews: reviewsView };
    var top = h('header', { class: 'nd-top' }, h('div', { class: 'nd-bar' }, h('div', { class: 'nd-brand' }, svg(ICON.logo), h('div', {}, "Nathan's Dashboard", h('small', { text: 'Trader WorkStation' }))), h('div', { class: 'nd-grow' }),
      h('span', { class: 'nd-upd', text: 'Updated ' + updated.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) }),
      h('button', { type: 'button', class: 'nd-btn ghost sm', text: 'Refresh', onclick: function () { load(true).then(function () { toast('Updated'); }); } }), themeSwitch(),
      h('button', { type: 'button', class: 'nd-btn ghost sm', text: 'Sign out', onclick: function () { try { sessionStorage.removeItem('twsNathan'); } catch (e) {} data = null; drawer = null; login(''); } })),
      h('nav', { class: 'nd-tabs', 'aria-label': 'Dashboard sections' }, TABS.map(function (t) {
        var cnt = t[0] === 'orders' || t[0] === 'responses' ? s.to_verify : 0;
        return h('button', { type: 'button', class: 'nd-tab', 'aria-current': String(tab === t[0]), onclick: function () { tab = t[0]; q = ''; filter = 'all'; render(); window.scrollTo(0, 0); } }, t[1], cnt ? h('span', { class: 'nd-badge', title: 'Waiting for you', text: String(cnt) }) : null);
      })));
    var page = h('div', { class: 'nd' }, top, h('main', { class: 'nd-main' }, views[tab]()));
    if (drawer) {
      var content = drawer.type === 'order' ? (order(drawer.ref) ? orderDrawer(order(drawer.ref)) : [closeBtn()]) : drawer.type === 'customer' ? customerDrawer(drawer.ref) : productDrawer(drawer.ref);
      page.appendChild(h('div', { class: 'nd-overlay', onclick: function (e) { if (e.target === e.currentTarget) closeDrawer(); } }, h('aside', { class: 'nd-drawer', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Details' }, content)));
    }
    root.appendChild(page); window.scrollTo(0, sy);
    if (drawer && focusDrawer) { var c = document.getElementById('ndClose'); if (c) c.focus(); focusDrawer = false; }
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && drawer) closeDrawer(); });
  if (tok) start(); else login('');
})();
