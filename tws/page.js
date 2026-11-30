(function () {
  var T = window.TWS, h = T.h, $ = function (s) { return document.querySelector(s); };
  var TSL = { awaiting_id: 'Action needed: add your Customer ID', pending: 'Waiting for approval', active: 'Indicator active', rejected: 'Action needed: check your Customer ID', revoked: 'Access removed' };
  var path = location.pathname, qs = new URLSearchParams(location.search);
  function fill(sel, list, fn) { var g = $(sel); if (!g) return; g.textContent = ''; list.forEach(function (p) { g.appendChild(fn(p)); }); }
  function setDays() { fetch('/api/config').then(function (r) { return r.json(); }).then(function (c) { document.querySelectorAll('.refund-days').forEach(function (e) { e.textContent = c.refundDays; }); }).catch(function () {}); }
  function status(el, text, ok) { el.textContent = text; el.className = (el.className.replace(/ (ok|bad)/g, '')) + (ok === undefined ? '' : ok ? ' ok' : ' bad'); }

  function bindForm(f, kind, ids, okText) {
    if (!f) return;
    var msg = f.querySelector('.msg') || $('#formStatusNotice');
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var b = f.querySelector('button[type=submit]'); b.disabled = true;
      var d = { kind: kind, name: $(ids.name).value, email: $(ids.email).value, message: $(ids.message).value, website: (f.querySelector('.hp') || {}).value || '' };
      T.post('/api/inbox', d).then(function () { f.reset(); status(msg, okText, true); }).catch(function (er) { status(msg, er.message, false); }).then(function () { b.disabled = false; });
    });
  }
  bindForm($('#liveForm'), 'live', { name: '#userName', email: '#userEmail', message: '#userReason' }, 'Thank you. You are on the list, and we sent you a confirmation email.');
  bindForm($('#contactForm'), 'contact', { name: '#cName', email: '#cEmail', message: '#cMessage' }, 'Thank you. We received your message and sent you a confirmation.');
  var lf = $('#lookupForm');
  if (lf) lf.addEventListener('submit', function (e) {
    e.preventDefault(); var m = lf.querySelector('.msg');
    T.post('/api/lookup', { email: $('#lEmail').value }).then(function () { status(m, 'If we found orders for that email, we sent you a link. It works for 30 minutes.', true); }).catch(function (er) { status(m, er.message, false); });
  });


  // live session block on the home page: date and time come from the admin
  function liveSection() {
    var sec = $('#live'); if (!sec) return;
    var pill = sec.querySelector('.offline-pill'), title = sec.querySelector('.live-title'), desc = sec.querySelector('.live-desc'), btn = sec.querySelector('.btn-submit-live'), note = $('#formStatusNotice');
    var defDesc = desc ? desc.textContent : '', meta = h('p', { class: 'note', style: 'margin-top:14px;font-weight:600' }); if (desc) desc.parentNode.insertBefore(meta, desc.nextSibling);
    function left(ms) { var m = Math.floor(ms / 60000), dd = Math.floor(m / 1440), hh = Math.floor((m % 1440) / 60), mm = m % 60; return dd ? dd + 'd ' + hh + 'h' : hh ? hh + 'h ' + mm + 'm' : Math.max(1, mm) + 'm'; }
    function paint(d) {
      var s = d.session, st = d.state, pt = pill && pill.querySelector('span:last-child'), dot = pill && pill.querySelector('.offline-dot');
      if (pt) pt.textContent = st === 'live' ? 'Live now' : st === 'scheduled' ? 'Scheduled' : 'Currently offline';
      if (dot) dot.style.background = st === 'none' ? '' : '#22c55e';
      var accent = 'date to be announced';
      if (st === 'live') accent = 'happening now';
      if (st === 'scheduled') accent = new Date(s.start).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
      if (title) { title.textContent = ''; title.appendChild(document.createTextNode(s && s.title ? s.title + ':' : 'Next live session:')); title.appendChild(h('br')); title.appendChild(h('span', { class: 'blue-accent', text: accent })); }
      if (desc) desc.textContent = s && s.description ? s.description : (st === 'none' ? 'No session is scheduled right now. Leave your details and we will email you as soon as the next one is set.' : defDesc);
      var bits = []; if (st === 'scheduled') bits.push('Starts in ' + left(new Date(s.start) - new Date())); if (s && s.capacity) bits.push(s.spotsLeft > 0 ? s.spotsLeft + ' of ' + s.capacity + ' spots left' : 'Fully booked');
      meta.textContent = bits.join(' · '); meta.hidden = !bits.length;
      var closed = s && !s.open; if (btn) { btn.disabled = !!closed; var sp = btn.querySelector('span'); if (sp) sp.textContent = st === 'none' ? '🔔 Notify me' : '📅 Reserve my spot'; }
      if (note && !/ (ok|bad)/.test(note.className)) note.textContent = closed ? (s.spotsLeft === 0 ? 'This session is fully booked.' : 'Registration for this session is closed.') : 'No spam. We only email you the session details.';
    }
    function load() { fetch('/api/live').then(function (r) { return r.json(); }).then(paint).catch(function () {}); }
    load(); setInterval(load, 60000);
  }
  liveSection();

  // product grids with category filters
  function shopGrid(gridSel, filterSel, withSearch) {
    T.products().then(function (all) {
      var cat = qs.get('cat') || 'all', q = '', box = $(filterSel);
      var cats = ['all'].concat(all.map(function (p) { return p.category; }).filter(function (c, i, a) { return a.indexOf(c) === i; }));
      function show() {
        var l = all.filter(function (p) { return (cat === 'all' || p.category.toLowerCase() === cat.toLowerCase()) && (p.name + ' ' + p.tagline + ' ' + p.category).toLowerCase().indexOf(q) > -1; });
        fill(gridSel, l, T.pcard); var e = $('#empty'); if (e) e.hidden = l.length > 0;
      }
      if (box) { cats.forEach(function (c) { box.appendChild(h('button', { class: 'filter-btn' + (c.toLowerCase() === cat.toLowerCase() ? ' active' : ''), text: c === 'all' ? 'All Products' : c, onclick: function (e) {
        cat = c; box.querySelectorAll('.filter-btn').forEach(function (x) { x.classList.toggle('active', x === e.currentTarget); }); show(); } })); }); }
      if (withSearch) { var s = $('#q'); if (s) s.addEventListener('input', function (e) { q = e.target.value.toLowerCase().trim(); show(); }); }
      show();
      document.querySelectorAll('.count').forEach(function (e) { e.textContent = all.length; });
      var topics = $('#topics');
      if (topics) { var cc = {}; all.forEach(function (p) { cc[p.category] = (cc[p.category] || 0) + 1; }); Object.keys(cc).forEach(function (c) { topics.appendChild(h('div', { class: 'tp-item' }, h('span', { class: 'tp-name', text: c }), h('span', { class: 'tp-sales', text: cc[c] + (cc[c] > 1 ? ' guides' : ' guide') }))); }); }
    });
  }
  if (path === '/' || path === '/index.html') { shopGrid('#productGrid', '#filters', false); fetch('/api/posts').then(function (r) { return r.json(); }).then(function (a) { fill('#posts', a.slice(0, 3), T.postcard); }); }
  if (path === '/products' || path === '/shop' || path === '/shop.html') shopGrid('#grid', '#filters', true);

  // product page
  if (path.indexOf('/p/') === 0) T.products().then(function (all) {
    var id = decodeURIComponent(path.slice(3)), w = $('#pwrap');
    var p = all.filter(function (x) { return x.id === id || x.alias === id; })[0]; w.textContent = '';
    if (!p) return w.appendChild(h('p', { text: 'Guide not found.' }));
    var msg = h('p', { class: 'msg', role: 'alert' }), buy = h('button', { class: 'btn-primary btn-wide', style: 'border:0;cursor:pointer;width:100%;justify-content:center', text: 'Buy now', onclick: function () { T.checkout([{ id: p.id, quantity: 1 }], buy, msg); } });
    w.appendChild(h('div', {}, h('div', { class: 'img' }, h('img', { src: p.image, alt: p.name })),
      h('p', { style: 'margin-top:22px' }, h('span', { class: 'category-pill ' + p.category, text: p.category })),
      h('h1', { style: 'font-size:clamp(2rem,4.6vw,3.1rem);line-height:1.1;letter-spacing:-.03em;margin:12px 0', text: p.name }), h('p', { class: 'lead', text: p.description }),
      h('h3', { style: 'margin-top:26px', text: 'Inside the guide' }), h('ul', { class: 'checks' }, p.features.map(function (f) { return h('li', { text: f }); })),
      h('p', { class: 'note', text: 'Educational use only. Trading involves substantial risk of loss. This is not financial advice.' })));
    w.appendChild(h('aside', { class: 'panel order-box', 'aria-label': 'Order' }, h('p', { class: 'big', text: T.money(p.price) }),
      h('p', { class: 'note', style: 'margin:4px 0 16px', text: p.format + ' · instant download and licence key after payment' }), buy,
      h('p', { style: 'margin-top:10px' }, h('button', { class: 'btn-glass', style: 'width:100%;justify-content:center;cursor:pointer', onclick: function () { T.add(p.id); } }, T.svg(T.ICON.cart(15)), h('span', { text: 'Add to Cart' }))), msg,
      h('p', { class: 'note' }, 'Full refund within ', h('span', { class: 'refund-days', text: '14' }), ' days. Secure checkout by Stripe.')));
    document.title = p.name + ' | Trader WorkStation'; setDays();
    fill('#grid', all.filter(function (x) { return x.id !== p.id; }).slice(0, 4), T.pcard);
  });

  // blog list + article
  if (path === '/blog') fetch('/api/posts').then(function (r) { return r.json(); }).then(function (a) { fill('#posts', a, T.postcard); });
  if (path.indexOf('/blog/') === 0) fetch('/api/posts/' + encodeURIComponent(path.slice(6))).then(function (r) { return r.json(); }).then(function (p) {
    var box = $('#article'); box.textContent = '';
    if (p.error) return box.appendChild(h('p', { text: 'Article not found.' }));
    document.title = p.title + ' | Trader WorkStation';
    box.appendChild(h('p', {}, h('a', { class: 'link', href: '/blog', text: '← All articles' })));
    box.appendChild(h('div', {}, h('span', { class: 'blog-tag', text: p.category }), ' ', h('span', { class: 'note', text: p.readMin + ' min read · ' + new Date(p.date).toLocaleDateString() })));
    box.appendChild(h('h1', { text: p.title })); box.appendChild(h('div', { class: 'hero-img' }, h('img', { src: p.image, alt: '' })));
    p.body.split(/\n\s*\n/).forEach(function (blk) { blk = blk.trim(); if (!blk) return; box.appendChild(/^## /.test(blk) ? h('h2', { text: blk.slice(3) }) : h('p', { text: blk })); });
    box.appendChild(h('p', { class: 'note', text: 'Educational use only. Not financial advice. Trading involves substantial risk of loss.' }));
  });

  // strategies: list, home teaser and detail
  function article(box, body) { body.split(/\n\s*\n/).forEach(function (blk) { blk = blk.trim(); if (!blk) return; box.appendChild(/^## /.test(blk) ? h('h2', { text: blk.slice(3) }) : h('p', { text: blk })); }); }
  if (path === '/strategies') fetch('/api/strategies').then(function (r) { return r.json(); }).then(function (a) { fill('#strats', a, T.stratcard); $('#empty').hidden = a.length > 0; });
  if (path === '/' || path === '/index.html') fetch('/api/strategies').then(function (r) { return r.json(); }).then(function (a) { if (a.length) { var s = $('#strategies'); if (s) { s.hidden = false; fill('#strats', a.slice(0, 3), T.stratcard); } } });
  if (path.indexOf('/strategies/') === 0) fetch('/api/strategies/' + encodeURIComponent(path.slice(12))).then(function (r) { return r.json(); }).then(function (s) {
    var box = $('#strategy'); box.textContent = '';
    if (s.error) return box.appendChild(h('p', { text: 'Strategy not found.' }));
    document.title = s.title + ' | Trader WorkStation';
    box.appendChild(h('p', {}, h('a', { class: 'link', href: '/strategies', text: '← All strategies' })));
    box.appendChild(h('div', {}, h('span', { class: 'blog-tag', text: s.category }), ' ', h('span', { class: 'note', text: new Date(s.date).toLocaleDateString() })));
    box.appendChild(h('h1', { text: s.title }));
    if (s.summary) box.appendChild(h('p', { class: 'lead', text: s.summary }));
    var f = s.files;
    if (f.video) {
      var v = h('video', { controls: 'controls', preload: 'metadata', playsinline: 'playsinline', style: 'width:100%;border-radius:18px;background:#000;margin:18px 0 6px' }, h('source', { src: f.video.url, type: f.video.mime }),
        f.captions ? h('track', { kind: 'captions', srclang: 'en', label: 'English', src: f.captions.url, default: 'default' }) : null, 'Your browser cannot play this video.');
      box.appendChild(v); box.appendChild(h('p', { class: 'note', text: f.captions ? 'English captions are on. Use the video player controls to turn them off.' : 'This video has no captions yet. The full text is below.' }));
    }
    if (f.audio) {
      box.appendChild(h('div', { class: 'panel', style: 'margin:16px 0' }, h('strong', { text: s.aiAudio ? 'Audio narration (AI-generated voice)' : 'Audio narration' }),
        h('audio', { controls: 'controls', preload: 'none', src: f.audio.url, style: 'width:100%;margin-top:10px' })));
    } else if ('speechSynthesis' in window && s.body) {
      var speaking = false, lb = h('button', { class: 'btn-sm', style: 'cursor:pointer', text: 'Listen' }), sb = h('button', { class: 'btn-sm ghost', style: 'cursor:pointer', text: 'Stop' });
      lb.addEventListener('click', function () {
        if (!speaking) { var u = new SpeechSynthesisUtterance(s.title + '. ' + s.body.replace(/^## /gm, '')); u.lang = 'en-US'; u.onend = function () { speaking = false; lb.textContent = 'Listen'; }; speechSynthesis.cancel(); speechSynthesis.speak(u); speaking = true; lb.textContent = 'Pause'; }
        else if (speechSynthesis.paused) { speechSynthesis.resume(); lb.textContent = 'Pause'; } else { speechSynthesis.pause(); lb.textContent = 'Resume'; }
      });
      sb.addEventListener('click', function () { speechSynthesis.cancel(); speaking = false; lb.textContent = 'Listen'; });
      window.addEventListener('beforeunload', function () { speechSynthesis.cancel(); });
      box.appendChild(h('div', { class: 'panel', style: 'margin:16px 0' }, h('strong', { text: 'Listen to this strategy' }), h('p', { class: 'note', style: 'margin:4px 0 12px', text: 'Read aloud by your browser’s built-in voice.' }), h('div', { style: 'display:flex;gap:10px' }, lb, sb)));
    }
    if (f.pdf) box.appendChild(h('div', { class: 'panel', style: 'margin:16px 0;display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap' },
      h('div', {}, h('strong', { text: 'PDF: ' + f.pdf.name }), h('div', { class: 'note', text: (f.pdf.size / 1048576).toFixed(1) + ' MB' })),
      h('div', { style: 'display:flex;gap:10px' }, h('a', { class: 'btn-sm ghost', href: f.pdf.url, target: '_blank', rel: 'noopener', text: 'Open PDF' }), h('a', { class: 'btn-sm', href: f.pdf.url + '?download=1', text: 'Download PDF' }))));
    if (s.body) { box.appendChild(h('h2', { text: f.video ? 'Transcript and notes' : 'Full text' })); article(box, s.body); }
    box.appendChild(h('p', { class: 'note', text: 'Educational use only. Not financial advice. Trading involves substantial risk of loss.' }));
  });

  // TradeStation Customer ID step (only for indicator products)
  var tsT = null, tsN = 0;
  function fdate(d) { return d ? new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : ''; }
  var tsPanel = function (o, sid, refresh) {
    var L = o.ts, st = L.status, editing = false, wrap = h('div', { class: 'tsbox' }), uid = 'ts' + (++tsN);
    // progress tracker: Order placed > Customer ID entered > Verified > Pack sent > Downloaded > Review
    var tracker = function () {
      var rows = [['Order placed', L.placed_at], ['Customer ID entered', L.id_at], ['Verified', L.verified_at], ['Pack sent to your email', L.sent_at], ['Downloaded', L.downloaded_at], ['Review (optional)', o.reviewed ? 'done' : null]], first = -1;
      rows.forEach(function (r, i) { if (!r[1] && first < 0) first = i; });
      return h('ol', { class: 'steps', 'aria-label': 'Order progress' }, rows.map(function (r, i) {
        var done = !!r[1], now = i === first, extra = null;
        if (i === 5) extra = o.reviewed ? h('span', { class: 'when', text: 'Thank you!' }) : h('a', { class: 'link', href: '/reviews.html?session_id=' + encodeURIComponent(sid), text: 'Write a review' });
        else if (done) extra = h('span', { class: 'when', text: fdate(r[1]) });
        else if (i === 3 && L.verified_at && L.pack_error) extra = h('span', { class: 'when warn', text: 'We will send it shortly' });
        return h('li', { class: done ? 'done' : now ? 'now' : '', 'aria-current': now ? 'step' : null }, h('span', { class: 'dot', text: done ? '✓' : String(i + 1) }), h('span', { class: 'lbl', text: r[0] }), extra);
      }));
    };
    var draw2 = function () {
      wrap.textContent = ''; clearTimeout(tsT);
      if (st === 'revoked') { wrap.appendChild(h('h3', { text: 'Access removed' })); wrap.appendChild(h('p', { class: 'note', text: 'Your access to this indicator was removed. Please contact support if you think this is a mistake.' })); return; }
      if (st === 'active') {
        wrap.appendChild(h('h3', { text: 'Verified. Your indicator is ready' }));
        wrap.appendChild(h('p', { class: 'note', style: 'margin-bottom:12px', text: L.sent_at ? 'We emailed your pack (zip file) to ' + (L.delivery_email || o.email) + '. You can also download it below.' : 'Licensed to TradeStation Customer ID ' + L.id + '. Download it below. We are also emailing the zip to you.' }));
        wrap.appendChild(tracker());
        if (!L.sent_at || !L.downloaded_at) tsT = setTimeout(refresh, 20000);
        return;
      }
      if (st === 'pending' && !editing) {
        wrap.appendChild(h('h3', { text: 'Thanks! We are checking your Customer ID' }));
        wrap.appendChild(h('p', { style: 'margin-bottom:6px' }, 'Customer ID: ', h('span', { class: 'key', text: L.id })));
        wrap.appendChild(h('p', { class: 'note', style: 'margin:0 0 14px', text: 'We usually verify within one business day. This page updates by itself and we email your pack the moment it is verified.' }));
        wrap.appendChild(tracker());
        wrap.appendChild(h('button', { class: 'btn-sm ghost', style: 'cursor:pointer;margin-top:14px', text: 'Wrong number? Edit it', onclick: function () { editing = true; draw2(); } }));
        tsT = setTimeout(refresh, 15000); return;
      }
      wrap.appendChild(h('h3', { text: st === 'rejected' ? 'Please check your Customer ID' : 'Last step: add your TradeStation Customer ID' }));
      if (st === 'rejected') wrap.appendChild(h('p', { class: 'msg bad', role: 'alert', text: L.note || 'We could not confirm that number. Please check it and send it again.' }));
      else wrap.appendChild(h('p', { class: 'note', style: 'margin-bottom:14px', text: 'Your payment went through. We use your Customer ID so the indicator works only on your TradeStation account.' }));
      wrap.appendChild(tracker());
      var a = h('input', { id: uid + 'a', class: 'form-input', inputmode: 'numeric', autocomplete: 'off', maxlength: 14, value: L.id || '', 'aria-describedby': uid + 'h' });
      var b = h('input', { id: uid + 'b', class: 'form-input', inputmode: 'numeric', autocomplete: 'off', maxlength: 14, value: L.id || '' });
      var em = h('input', { id: uid + 'e', class: 'form-input', type: 'email', autocomplete: 'email', maxlength: 200, value: L.delivery_email || o.email || '' });
      var m = h('p', { class: 'msg', role: 'alert' }), go = h('button', { class: 'btn-primary', type: 'submit', style: 'border:0;cursor:pointer', text: st === 'pending' ? 'Save the new ID' : 'Send my Customer ID' });
      var f = h('form', { class: 'idform', novalidate: 'novalidate', onsubmit: function (e) {
        e.preventDefault(); var v = a.value.replace(/[\s-]/g, ''), v2 = b.value.replace(/[\s-]/g, ''), mail = em.value.trim();
        if (!v) return status(m, 'Please enter your TradeStation Customer ID.', false);
        if (!/^\d{4,12}$/.test(v)) return status(m, 'A Customer ID is made of numbers only (4 to 12 digits).', false);
        if (v !== v2) return status(m, 'The two numbers do not match. Please re-type them.', false);
        if (mail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) return status(m, 'Please check the email address for your files.', false);
        go.disabled = true; go.textContent = 'Sending…';
        T.post('/api/order/customer-id', { session_id: sid, customer_id: v, confirm_id: v2, delivery_email: mail }).then(function () { refresh(); })
          .catch(function (er) { status(m, er.message, false); go.disabled = false; go.textContent = 'Send my Customer ID'; });
      } },
        h('label', { for: uid + 'a', text: 'TradeStation Customer ID' }), a,
        h('p', { id: uid + 'h', class: 'note', style: 'margin:6px 0 14px', text: 'Numbers only, for example 123456.' }),
        h('label', { for: uid + 'b', text: 'Type it again to confirm' }), b,
        h('label', { for: uid + 'e', style: 'margin-top:14px', text: 'Send my files to this email' }), em,
        h('p', { class: 'note', style: 'margin:6px 0 0', text: 'We email your indicator pack (zip file) here once it is verified.' }),
        h('p', { class: 'safe', text: '🔒 Never enter your TradeStation password. We only need the Customer ID number.' }),
        h('details', { class: 'tsfaq' }, h('summary', { text: 'Where do I find my Customer ID?' }), h('p', { class: 'note', text: 'It is shown in your TradeStation account details and on your account statements. Not sure? Contact TradeStation support, or reply to your receipt email and we will help.' })),
        h('div', { style: 'margin-top:16px;display:flex;gap:10px;align-items:center;flex-wrap:wrap' }, go, editing ? h('button', { type: 'button', class: 'btn-sm ghost', style: 'cursor:pointer', text: 'Cancel', onclick: function () { editing = false; draw2(); } }) : null), m);
      wrap.appendChild(f);
    };
    draw2(); return wrap;
  };

  // activate page: every indicator order that still needs (or has) a Customer ID
  var act = $('#activate');
  if (act) {
    var sids = [], add = function (s) { if (s && sids.indexOf(s) < 0) sids.push(s); };
    add(qs.get('session_id')); try { JSON.parse(localStorage.getItem('tws_orders') || '[]').forEach(add); } catch (e) {}
    var load = function () {
      Promise.all(sids.map(function (s) { return fetch('/api/order?session_id=' + encodeURIComponent(s)).then(function (r) { return r.ok ? r.json() : null; }).then(function (o) { return o && o.ts ? { o: o, s: s } : null; }).catch(function () { return null; }); })).then(function (list) {
        list = list.filter(Boolean); act.textContent = '';
        if (!list.length) {
          act.appendChild(h('div', { class: 'panel' }, h('h3', { text: 'No indicator order found on this device' }),
            h('p', { class: 'note', style: 'margin:8px 0 16px', text: 'Open the order link from your receipt email, or we can email you a fresh link.' }),
            h('a', { class: 'btn-sm', href: '/find-orders.html', text: 'Find my orders' }), ' ', h('a', { class: 'btn-sm ghost', href: '/products', text: 'Browse products' })));
          return;
        }
        list.forEach(function (x) { act.appendChild(h('div', { class: 'panel', style: 'margin-bottom:18px' }, h('strong', { text: x.o.items.map(function (i) { return i.name; }).join(', ') }), h('div', { class: 'note', text: 'Order paid with ' + x.o.email }), tsPanel(x.o, x.s, load))); });
      });
    };
    fetch('/api/auth/orders').then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }).then(function (os) { os.forEach(function (o) { add(o.session_id); }); load(); });
  }

  // customer dashboard: orders + order progress + quick links (signed in, or as a guest on this device)
  var dash = $('#dashboard');
  if (dash) {
    var loadDash = function () {
      Promise.all([
        fetch('/api/auth/me').then(function (r) { return r.json(); }).catch(function () { return { user: null }; }),
        fetch('/api/auth/orders').then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }),
        fetch('/api/auth/config').then(function (r) { return r.json(); }).catch(function () { return { enabled: false }; })
      ]).then(function (x) {
        var user = x[0].user, sids = [], add = function (s) { if (s && sids.indexOf(s) < 0) sids.push(s); };
        add(qs.get('session_id')); (x[1] || []).forEach(function (o) { add(o.session_id); }); try { JSON.parse(localStorage.getItem('tws_orders') || '[]').forEach(add); } catch (e) {}
        Promise.all(sids.slice(0, 12).map(function (s) { return fetch('/api/order?session_id=' + encodeURIComponent(s)).then(function (r) { return r.ok ? r.json() : null; }).then(function (o) { return o && (o.status === 'paid' || o.status === 'refund_requested' || o.status === 'refunded') ? { o: o, s: s } : null; }).catch(function () { return null; }); }))
          .then(function (list) { drawDash(user, list.filter(Boolean), x[2].enabled); });
      });
    };
    var drawDash = function (user, list, gEnabled) {
      dash.textContent = '';
      var first = user ? String(user.name || user.email).split(' ')[0] : '';
      var t = document.getElementById('dashTitle'); if (t) t.textContent = user ? 'Welcome back, ' + first : 'Your dashboard';
      list.sort(function (a, b) { var n = function (x) { return x.o.ts && (x.o.ts.status === 'awaiting_id' || x.o.ts.status === 'rejected') ? 0 : 1; }; return n(a) - n(b) || String(b.o.placed_at).localeCompare(String(a.o.placed_at)); });
      var active = list.filter(function (x) { return x.o.status !== 'refunded'; });
      var need = active.filter(function (x) { return x.o.ts && (x.o.ts.status === 'awaiting_id' || x.o.ts.status === 'rejected'); }).length;
      var wait = active.filter(function (x) { return x.o.ts && x.o.ts.status === 'pending'; }).length;
      var ready = active.filter(function (x) { return x.o.ts && x.o.ts.status === 'active'; }).length;
      if (!user && gEnabled) dash.appendChild(h('div', { class: 'panel dash-guest' }, h('div', {}, h('h3', { text: 'You are browsing as a guest' }), h('p', { class: 'note', text: 'Sign in with Google to see all your orders on any device. Without signing in, we can only show orders from this browser.' })),
        h('button', { class: 'btn-primary', type: 'button', style: 'border:0;cursor:pointer', text: 'Continue with Google', onclick: function () { if (window.twsOpenLogin) window.twsOpenLogin(); } })));
      dash.appendChild(h('div', { class: 'dash-stats' }, [['Orders', String(active.length), ''], ['Need your Customer ID', String(need), need ? 'hot' : ''], ['Waiting for approval', String(wait), ''], ['Indicators ready', String(ready), '']].map(function (s) { return h('div', { class: 'dash-stat ' + s[2] }, h('div', { class: 'k', text: s[0] }), h('div', { class: 'v', text: s[1] })); })));
      dash.appendChild(h('div', { class: 'dash-actions' }, [['/products', 'Browse products', 'Find your next indicator or guide'], ['/activate.html', 'Activate an indicator', 'Add your TradeStation Customer ID'], ['/reviews.html', 'Reviews', 'Rate your purchase or read others'], ['/contact.html', 'Get help', 'Questions about an order']].map(function (a) { return h('a', { class: 'dash-act', href: a[0] }, h('strong', { text: a[1] }), h('span', { text: a[2] })); })));
      dash.appendChild(h('h2', { class: 'dash-h', text: 'Your orders' }));
      if (!list.length) {
        dash.appendChild(h('div', { class: 'panel' }, h('h3', { text: 'No orders yet' }), h('p', { class: 'note', style: 'margin:8px 0 16px', text: user ? 'When you buy something it will appear here with its progress.' : 'Orders made in this browser appear here. Bought on another device? Use Find my orders.' }),
          h('a', { class: 'btn-sm', href: '/products', text: 'Browse products' }), ' ', h('a', { class: 'btn-sm ghost', href: '/find-orders.html', text: 'Find my orders' })));
        return;
      }
      list.forEach(function (x) {
        var o = x.o, ind = !!o.ts, st = o.status === 'refunded' ? 'Refunded' : o.status === 'refund_requested' ? 'Refund requested' : ind ? ({ awaiting_id: 'Add your Customer ID', pending: 'Waiting for approval', active: 'Active', rejected: 'Needs a correction', revoked: 'Access removed' }[o.ts.status] || 'Paid') : 'Paid';
        var card = h('div', { class: 'panel dash-order' }, h('div', { class: 'dash-oh' }, h('div', {}, h('strong', { text: o.items.map(function (i) { return i.name + (i.quantity > 1 ? ' ×' + i.quantity : ''); }).join(', ') }), h('div', { class: 'note', text: (o.placed_at ? new Date(o.placed_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) + ' · ' : '') + T.cents(o.amount) })),
          h('div', { class: 'dash-or' }, h('span', { class: 'dash-chip' + (ind && (o.ts.status === 'awaiting_id' || o.ts.status === 'rejected') ? ' hot' : o.ts && o.ts.status === 'active' ? ' ok' : ''), text: st }), h('a', { class: 'btn-sm ghost', href: '/success.html?session_id=' + encodeURIComponent(x.s), text: 'Open order' }))));
        if (ind && o.status !== 'refunded') card.appendChild(tsPanel(o, x.s, loadDash));
        else if (o.status !== 'refunded') card.appendChild(h('p', { class: 'note', style: 'margin-top:10px', text: 'Your downloads are on the order page.' }));
        dash.appendChild(card);
      });
    };
    window.addEventListener('tws-auth', loadDash);
    loadDash();
  }

  // reviews page: summary like an app store + list + write a review (verified buyers only)
  var rvBox = $('#reviews');
  if (rvBox) {
    var stars = function (n) { return '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n); };
    var loadRv = function () {
      fetch('/api/reviews').then(function (r) { return r.json(); }).then(function (d) {
        rvBox.textContent = '';
        var max = Math.max.apply(null, d.dist.concat(1));
        rvBox.appendChild(h('div', { class: 'panel rv-sum' },
          h('div', { class: 'rv-score' }, h('div', { class: 'rv-big', text: d.count ? d.average.toFixed(1) : '–' }), h('div', { class: 'rv-stars', 'aria-hidden': 'true', text: stars(Math.round(d.average)) }), h('div', { class: 'note', text: d.count ? d.count + (d.count === 1 ? ' review' : ' reviews') : 'No reviews yet' })),
          h('div', { class: 'rv-bars' }, [5, 4, 3, 2, 1].map(function (n) { return h('div', { class: 'rv-row' }, h('span', { text: String(n) }), h('div', { class: 'rv-track' }, h('div', { class: 'rv-fill', style: 'width:' + Math.round(d.dist[n - 1] / max * 100) + '%' })), h('span', { class: 'note', text: String(d.dist[n - 1]) })); }))));
        var slot = h('div', { id: 'rvForm' }); rvBox.appendChild(slot); writeBox(slot);
        rvBox.appendChild(h('h2', { class: 'section-title', style: 'font-size:1.5rem;margin:30px 0 8px', text: 'What customers say' }));
        if (!d.items.length) rvBox.appendChild(h('p', { class: 'note', text: 'Be the first to leave a review after your purchase.' }));
        d.items.forEach(function (r) {
          rvBox.appendChild(h('article', { class: 'rv-item' }, h('div', { class: 'rv-top' }, h('strong', { text: r.name }), h('span', { class: 'rv-badge', text: 'Verified buyer' })),
            h('div', { class: 'rv-line' }, h('span', { class: 'rv-stars', 'aria-label': r.rating + ' out of 5 stars', text: stars(r.rating) }), h('span', { class: 'note', text: new Date(r.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) + (r.product ? ' · ' + r.product : '') })),
            r.text ? h('p', { text: r.text }) : null));
        });
      });
    };
    var writeBox = function (slot) {
      var sids = [], addSid = function (s) { if (s && sids.indexOf(s) < 0) sids.push(s); };
      addSid(qs.get('session_id')); try { JSON.parse(localStorage.getItem('tws_orders') || '[]').forEach(addSid); } catch (e) {}
      // orders on this device + orders on the signed-in Google account (so a buyer on a new device can still review)
      Promise.all([
        fetch('/api/auth/orders').then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }),
        fetch('/api/auth/me').then(function (r) { return r.json(); }).catch(function () { return { user: null }; }),
        fetch('/api/auth/config').then(function (r) { return r.json(); }).catch(function () { return { enabled: false }; })
      ]).then(function (x) {
        (Array.isArray(x[0]) ? x[0] : []).forEach(function (o) { addSid(o && o.session_id); });
        return Promise.all(sids.map(function (s) { return fetch('/api/order?session_id=' + encodeURIComponent(s)).then(function (r) { return r.ok ? r.json() : null; }).then(function (o) { return o && (o.status === 'paid' || o.status === 'refund_requested') ? { o: o, s: s } : null; }).catch(function () { return null; }); })).then(function (l) { return { l: l, signedIn: !!x[1].user, google: !!x[2].enabled }; });
      }).then(function (z) {
        var l = z.l.filter(Boolean); var open = l.filter(function (x) { return !x.o.reviewed; })[0];
        if (!l.length) {
          // no order found: still show the review box, locked, with the next step (reviews stay buyers-only so they are real)
          var ghost = [1, 2, 3, 4, 5].map(function () { return h('span', { class: 'rv-star', 'aria-hidden': 'true', style: 'opacity:.85;cursor:default', text: '★' }); });
          return slot.appendChild(h('div', { class: 'panel', style: 'margin-top:18px' }, h('h3', { text: 'Write a review' }), h('div', { class: 'rv-pick' }, ghost),
            h('p', { class: 'note', style: 'margin:6px 0 0', text: 'Only customers who bought from us can post a review, so every review you read here is real. Bought something? Open your order link, or find your orders, to rate your purchase.' }),
            h('p', { style: 'margin-top:14px;display:flex;gap:10px;flex-wrap:wrap' },
              !z.signedIn && z.google ? h('button', { class: 'btn-primary', type: 'button', style: 'border:0;cursor:pointer', text: 'Continue with Google', onclick: function () { if (window.twsOpenLogin) window.twsOpenLogin(); } }) : null,
              h('a', { class: z.signedIn || !z.google ? 'btn-primary' : 'btn-sm ghost', href: '/find-orders.html', text: 'Find my orders' }),
              h('a', { class: 'btn-sm ghost', href: '/products', text: 'Browse products' }))));
        }
        if (!open) return slot.appendChild(h('p', { class: 'note', style: 'margin-top:18px', text: 'Thank you for reviewing your order!' }));
        var rating = 0, btns = [1, 2, 3, 4, 5].map(function (n) { return h('button', { type: 'button', class: 'rv-star', 'aria-label': n + ' star' + (n > 1 ? 's' : ''), text: '★', onclick: function () { rating = n; btns.forEach(function (b, i) { b.className = 'rv-star' + (i < n ? ' on' : ''); }); } }); });
        var name = h('input', { class: 'form-input', maxlength: 40, placeholder: 'Your name (optional)', 'aria-label': 'Your name' }), txt = h('textarea', { class: 'form-input', rows: 3, maxlength: 600, placeholder: 'Tell others what you think (optional)', 'aria-label': 'Your review' }), m = h('p', { class: 'msg', role: 'alert' });
        slot.appendChild(h('div', { class: 'panel', style: 'margin-top:18px' }, h('h3', { text: 'Rate your purchase: ' + open.o.items.map(function (i) { return i.name; }).join(', ') }), h('div', { class: 'rv-pick' }, btns), name, h('div', { style: 'height:10px' }), txt,
          h('p', { style: 'margin-top:12px' }, h('button', { class: 'btn-primary', style: 'border:0;cursor:pointer', text: 'Post my review', onclick: function () {
            if (!rating) return status(m, 'Please tap the stars to choose a rating.', false);
            T.post('/api/reviews', { session_id: open.s, rating: rating, name: name.value, text: txt.value }).then(loadRv).catch(function (e) { status(m, e.message, false); });
          } })), m));
      });
    };
    loadRv();
  }

  // order page
  var box = $('#order');
  if (box && path === '/success.html') {
    var sid = qs.get('session_id'), tries = 0; try { localStorage.removeItem('tws_cart'); } catch (e) {}
    var say = function (t) { box.textContent = ''; box.appendChild(h('p', { text: t })); };
    var poll = function () {
      if (!sid) return say('No order found in this link.');
      fetch('/api/order?session_id=' + encodeURIComponent(sid)).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); }).then(function (x) {
        if (!x.ok) return say(x.d.error || 'Order not found.');
        if (x.d.status === 'pending' && ++tries < 60) { say('Confirming your payment…'); return setTimeout(poll, 2000); }
        draw(x.d);
      }).catch(function () { if (++tries < 60) setTimeout(poll, 2000); else say('We could not reach the server. Reload this page.'); });
    };
    var draw = function (o) {
      box.textContent = '';
      box.appendChild(h('p', {}, 'Status: ', h('span', { class: 'status ' + o.status, text: o.status.replace('_', ' ') })));
      if (o.status === 'pending') return box.appendChild(h('p', { text: 'Payment is still being confirmed. Reload this page in a minute.' }));
      if (o.status === 'expired') return box.appendChild(h('p', { text: 'This checkout expired and no payment was taken.' }));
      if (o.status === 'refunded') return box.appendChild(h('p', { text: 'This order was refunded. Downloads and keys are no longer available.' }));
      try { var os = JSON.parse(localStorage.getItem('tws_orders') || '[]'); if (os.indexOf(sid) < 0) { os.unshift(sid); localStorage.setItem('tws_orders', JSON.stringify(os.slice(0, 5))); } } catch (e) {}
      if (o.email) box.appendChild(h('p', { class: 'note', text: 'Paid with ' + o.email + ' · total ' + T.cents(o.amount) + (o.code ? ' (code ' + o.code + ')' : '') + '. A receipt was emailed to you.' }));
      if (o.ts) box.appendChild(tsPanel(o, sid, poll));
      o.items.forEach(function (it) {
        var locked = o.ts && o.ts.products.indexOf(it.id) > -1 && o.ts.status !== 'active';
        box.appendChild(h('div', { class: 'citem' }, h('div', {}, h('strong', { text: it.name + ' × ' + it.quantity }),
          o.licenses.filter(function (l) { return l.id === it.id; }).map(function (l) { return h('div', { style: 'margin-top:6px' }, 'Licence key: ', h('span', { class: 'key', text: l.key })); })),
          locked ? h('span', { class: 'note', text: o.ts.status === 'pending' ? 'Ready after approval' : 'Ready after Customer ID' }) : h('a', { class: 'btn-sm', href: '/download/' + o.token + '/' + it.id, text: 'Download' })));
      });
      if (o.status === 'refund_requested') box.appendChild(h('p', { style: 'margin-top:16px', text: 'Your refund request was received. We will review it soon.' }));
      else if (o.refundable) {
        var r = h('textarea', { class: 'form-input', rows: 2, maxlength: 500, 'aria-label': 'Reason for refund (optional)' }), m = h('p', { class: 'msg', role: 'status' });
        box.appendChild(h('h3', { style: 'margin-top:22px', text: 'Request a refund' }));
        box.appendChild(h('p', { class: 'note', style: 'margin-bottom:8px', text: 'Full refund until ' + new Date(o.refundUntil).toLocaleDateString() + '. Optional reason:' })); box.appendChild(r);
        box.appendChild(h('p', { style: 'margin-top:10px' }, h('button', { class: 'btn-sm ghost', style: 'cursor:pointer', text: 'Request refund', onclick: function () { T.post('/api/refund', { session_id: sid, reason: r.value }).then(poll).catch(function (e) { status(m, e.message, false); }); } }))); box.appendChild(m);
      } else box.appendChild(h('p', { class: 'note', style: 'margin-top:16px', text: 'The refund window for this order has ended.' }));
      T.products().then(function (all) {
        var owned = o.items.map(function (i) { return i.id; }), rec = all.filter(function (p) { return owned.indexOf(p.id) < 0; }).slice(0, 3);
        if (!rec.length) return; $('#next').hidden = false; fill('#nextgrid', rec, T.pcard);
      });
    };
    poll();
  }

  // my account (signed in with Google)
  var accBox = $('#account');
  if (accBox) {
    var renderAccount = function () {
      fetch('/api/auth/me').then(function (r) { return r.json(); }).then(function (d) {
        accBox.textContent = '';
        if (!d.user) {
          accBox.appendChild(h('p', { text: 'Sign in with Google to see your orders and get personal help from the assistant.' }));
          if (T.auth.cfg && T.auth.cfg.enabled) accBox.appendChild(h('p', {}, h('button', { class: 'btn-sm', style: 'cursor:pointer', text: 'Sign in with Google', onclick: T.openLogin })));
          else accBox.appendChild(h('p', { class: 'note', text: 'Google sign-in is not turned on for this site yet.' }));
          return;
        }
        accBox.appendChild(h('div', { style: 'display:flex;align-items:center;gap:14px;margin-bottom:18px' }, d.user.picture ? h('img', { src: d.user.picture, alt: '', width: 52, height: 52, referrerpolicy: 'no-referrer', style: 'border-radius:50%' }) : null, h('div', {}, h('strong', { text: d.user.name }), h('div', { class: 'note', text: d.user.email }))));
        accBox.appendChild(h('h3', { text: 'Your orders' }));
        var list = h('div', {}, h('p', { class: 'note', text: 'Loading…' })); accBox.appendChild(list);
        fetch('/api/auth/orders').then(function (r) { return r.json(); }).then(function (os) {
          list.textContent = ''; if (!os.length) list.appendChild(h('p', { class: 'note', text: 'No orders yet. Orders you pay for with this Google email appear here.' }));
          os.forEach(function (o) { list.appendChild(h('div', { class: 'citem' }, h('div', {}, h('strong', { text: o.items.map(function (i) { return i.name + ' ×' + i.quantity; }).join(', ') }), h('div', { class: 'note', text: new Date(o.created_at).toLocaleDateString() + ' · ' + T.cents(o.amount) + ' · ' + o.status.replace('_', ' ') + (o.ts ? ' · ' + TSL[o.ts] : '') })), h('a', { class: 'btn-sm', href: '/success.html?session_id=' + encodeURIComponent(o.session_id), text: 'Open order' }))); });
        });
        accBox.appendChild(h('p', { style: 'margin-top:26px' }, h('button', { class: 'btn-sm ghost', style: 'cursor:pointer', text: 'Delete my account', onclick: function () { if (confirm('Delete your account? Your orders and downloads stay available from their order links.')) T.post('/api/auth/delete', {}).then(function () { T.auth.user = null; window.location.href = '/'; }); } })));
      });
    };
    window.addEventListener('tws-auth', renderAccount); renderAccount();
  }

  // my orders (emailed link)
  var mo = $('#myorders');
  if (mo) fetch('/api/my-orders?t=' + encodeURIComponent(qs.get('t') || '')).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); }).then(function (x) {
    mo.textContent = '';
    if (!x.ok) return mo.appendChild(h('p', {}, x.d.error + ' ', h('a', { class: 'link', href: '/find-orders.html', text: 'Request a new link' })));
    try { localStorage.setItem('tws_orders', JSON.stringify(x.d.filter(function (o) { return o.status !== 'refunded'; }).map(function (o) { return o.session_id; }).slice(0, 5))); } catch (e) {}
    x.d.forEach(function (o) { mo.appendChild(h('div', { class: 'citem' }, h('div', {}, h('strong', { text: o.items.map(function (i) { return i.name + ' ×' + i.quantity; }).join(', ') }),
      h('div', { class: 'note', text: new Date(o.created_at).toLocaleDateString() + ' · ' + T.cents(o.amount) + ' · ' + o.status.replace('_', ' ') + (o.ts ? ' · ' + TSL[o.ts] : '') })), h('a', { class: 'btn-sm', href: '/success.html?session_id=' + encodeURIComponent(o.session_id), text: 'Open order' }))); });
  });
  setDays();
})();
