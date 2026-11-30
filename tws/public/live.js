/* Live page: shows the right player for the current session and updates itself. */
(function () {
  var MUX_SRC = 'https://cdn.jsdelivr.net/npm/@mux/mux-player@3.13.4';
  var $ = function (id) { return document.getElementById(id); };
  var stage = $('liveStage'), badge = $('liveBadge'), badgeText = $('liveBadgeText'), titleEl = $('liveTitle'), descEl = $('liveDesc'), fsBtn = $('liveFs'), nextEl = $('liveNext');
  var baseTitle = document.title, cur = '', pollT = null, countT = null, tokenT = null, lastData = null, nextLoaded = false;

  function h(tag, props) {
    var el = document.createElement(tag);
    for (var k in (props || {})) { var v = props[k]; if (k === 'text') el.textContent = v; else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v); else if (v !== null && v !== undefined && v !== false) el.setAttribute(k, v); }
    (function add(list) {
      for (var i = 0; i < list.length; i++) { var c = list[i]; if (c == null || c === false) continue; if (Array.isArray(c)) add(c); else el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); }
    })(Array.prototype.slice.call(arguments, 2));
    return el;
  }
  function getSid() {
    var m = /[?&]session_id=([^&]+)/.exec(location.search), sid = m ? decodeURIComponent(m[1]) : '';
    try { if (sid) sessionStorage.setItem('tws_live_sid', sid); else sid = sessionStorage.getItem('tws_live_sid') || ''; } catch (e) {}
    return sid;
  }
  function getJSON(url) { return fetch(url, { cache: 'no-store', credentials: 'same-origin' }).then(function (r) { return r.json(); }); }
  function postJSON(url, body) {
    return fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, status: r.status, data: d }; }); });
  }
  function clearTimers() { clearInterval(countT); clearTimeout(tokenT); countT = tokenT = null; }
  function panel(title, text, actions, extra) {
    clearTimers(); stage.textContent = ''; stage.className = 'live-stage has-panel';
    stage.appendChild(h('div', { class: 'live-panel' }, h('h3', { text: title }), extra || null, text ? h('p', { text: text }) : null, actions && actions.length ? h('div', { class: 'live-actions' }, actions) : null));
    if (extra && extra._start) extra._start();
  }
  var linkBtn = function (text, href, ghost) { return h('a', { class: 'btn-sm' + (ghost ? ' ghost' : ''), href: href, text: text }); };
  function player(node) { clearTimers(); stage.textContent = ''; stage.className = 'live-stage'; stage.appendChild(node); }

  // ---------- players ----------
  function youtube(id, title) {
    player(h('iframe', { src: 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) + '?rel=0&playsinline=1&autoplay=1&mute=1', title: title || 'Live session', allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowfullscreen: 'allowfullscreen', referrerpolicy: 'strict-origin-when-cross-origin' }));
  }
  function loadMux() { if (document.querySelector('script[data-mux-player]')) return; var s = h('script', { type: 'module', src: MUX_SRC, 'data-mux-player': '1' }); document.head.appendChild(s); }
  function mux(playbackId, token) {
    loadMux();
    var p = h('mux-player', { 'playback-id': playbackId, 'stream-type': 'live', autoplay: 'muted', 'disable-cookies': '', 'disable-tracking': '' });
    if (token) p.setAttribute('playback-token', token);
    player(p); return p;
  }
  function gate(kind) {
    var signedOut = kind === 'signed-out', acts = [];
    if (signedOut) acts.push(h('button', { class: 'btn-sm', type: 'button', text: 'Sign in', onclick: function () { var b = document.querySelector('.acct-btn'); if (b) b.click(); else location.href = '/my-account.html'; } }));
    acts.push(linkBtn('Find my orders', '/find-orders.html', signedOut), linkBtn('Browse products', '/products', true));
    panel('This session is for customers', signedOut ? 'Sign in with the account you bought with, or open the order link from your receipt email, to watch.' : 'We could not find a paid order for this account. If you bought with a different email, sign in with that one, or open the order link from your receipt email.', acts);
  }
  function protectedStream(d) {
    panel('Checking your access…', '');
    postJSON('/api/live/playback-token', { session_id: getSid() }).then(function (r) {
      if (!lastData || lastData.status !== 'live') return;   // stream ended while we waited
      if (r.ok && r.data.token) {
        var p = mux(r.data.playbackId, r.data.token);
        tokenT = setTimeout(function refresh() {
          postJSON('/api/live/playback-token', { session_id: getSid() }).then(function (n) {
            if (n.ok && n.data.token && lastData && lastData.status === 'live') { try { p.playbackToken = n.data.token; } catch (e) {} p.setAttribute('playback-token', n.data.token); tokenT = setTimeout(refresh, Math.max(60, n.data.expiresIn - 600) * 1000); }
          });
        }, Math.max(60, (r.data.expiresIn || 3600) - 600) * 1000);
      } else if (r.status === 401) gate('signed-out');
      else if (r.status === 403) gate('no-order');
      else if (r.status === 409) { cur = ''; poll(); }
      else panel('We could not start the stream', r.data.error || 'Please try again in a moment.', [h('button', { class: 'btn-sm', type: 'button', text: 'Try again', onclick: function () { protectedStream(d); } })]);
    }).catch(function () { panel('We could not start the stream', 'Please check your internet connection and try again.', [h('button', { class: 'btn-sm', type: 'button', text: 'Try again', onclick: function () { protectedStream(d); } })]); });
  }

  // ---------- states ----------
  var fsOK = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  fsBtn.addEventListener('click', function () {
    var el = stage, f = el.requestFullscreen || el.webkitRequestFullscreen;
    if (document.fullscreenElement || document.webkitFullscreenElement) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } else if (f) f.call(el);
  });
  function countdown(iso) {
    var out = h('div', { class: 'live-count', 'aria-hidden': 'true' }), t = new Date(iso).getTime();
    function tick() {
      var s = Math.max(0, Math.round((t - Date.now()) / 1000)), d = Math.floor(s / 86400), hh = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60, p = function (n) { return (n < 10 ? '0' : '') + n; };
      out.textContent = (d ? d + 'd ' : '') + p(hh) + ':' + p(m) + ':' + p(ss);
    }
    tick(); out._start = function () { tick(); countT = setInterval(tick, 1000); }; return out;
  }
  function render(d) {
    lastData = d;
    var st = d.status, key = [st, d.provider, d.protected, d.youtubeId || '', d.muxPlaybackId || '', d.startsAt || ''].join('|');
    badge.hidden = st === 'off';
    badge.className = 'live-badge' + (st === 'starting' ? ' soon' : st === 'ended' ? ' over' : '');
    badgeText.textContent = st === 'live' ? 'LIVE' : st === 'starting' ? 'STARTING SOON' : st === 'ended' ? 'ENDED' : '';
    titleEl.hidden = !(d.title && st !== 'off'); titleEl.textContent = d.title || '';
    descEl.hidden = !(d.description && st !== 'off'); descEl.textContent = d.description || '';
    fsBtn.hidden = !(st === 'live' && fsOK);
    document.title = st === 'live' ? '● LIVE: ' + (d.title || 'Live session') + ' | TraderWorkStation' : baseTitle;
    if (key === cur) return; cur = key;
    var reserve = linkBtn('Reserve my spot', '/#live');
    if (st === 'live') {
      if (d.youtubeId) youtube(d.youtubeId, d.title);
      else if (d.protected) protectedStream(d);
      else if (d.muxPlaybackId) mux(d.muxPlaybackId, '');
      else panel('Live', 'The player is being set up. This page updates by itself.');
    } else if (st === 'starting') {
      panel('Starting soon', d.startsAt && new Date(d.startsAt) > new Date() ? 'The session begins when the timer ends. This page updates by itself, so you can leave it open.' : 'The session will begin shortly. This page updates by itself, so you can leave it open.', [], d.startsAt && new Date(d.startsAt) > new Date() ? countdown(d.startsAt) : null);
    } else if (st === 'ended') {
      panel('This session has ended', 'Thanks for joining. See you at the next one.', [reserve]);
    } else {
      panel('No live session right now', 'When a session is on, it will appear here automatically. Reserve your spot and we will email you.', [reserve, linkBtn('Browse products', '/products', true)]);
    }
  }
  function poll() {
    clearTimeout(pollT);
    getJSON('/api/live/stream').then(function (d) {
      try { render(d); } catch (e) { cur = ''; if (window.console) console.error('live render', e); }
    }, function () { if (!lastData) panel('We could not load the session', 'Please refresh the page in a moment.'); })
      .then(function () { pollT = setTimeout(poll, document.hidden ? 60000 : 15000); });
  }

  // ---------- next scheduled session (existing schedule) ----------
  function loadNext() {
    getJSON('/api/live').then(function (d) {
      nextEl.textContent = '';
      if (!d || d.state === 'none' || !d.session) {
        nextEl.appendChild(h('h3', { text: 'Next session' })); nextEl.appendChild(h('p', { text: 'No session is scheduled yet. Leave your details and we will email you when the next one is set.' }));
        nextEl.appendChild(h('div', { class: 'live-actions' }, linkBtn('Notify me', '/#live')));
      } else {
        var s = d.session, local = ''; try { local = new Date(s.start).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }); } catch (e) {}
        nextEl.appendChild(h('h3', { text: (d.state === 'live' ? 'On now: ' : 'Next session: ') + s.title }));
        nextEl.appendChild(h('p', { text: local ? 'Your time: ' + local : s.when }));
        if (s.description) nextEl.appendChild(h('p', { text: s.description }));
        if (s.open) nextEl.appendChild(h('div', { class: 'live-actions' }, linkBtn('Reserve my spot', '/#live')));
      }
      nextEl.hidden = false;
    }).catch(function () {});
  }

  window.addEventListener('tws-auth', function () { if (lastData && lastData.status === 'live' && lastData.protected) protectedStream(lastData); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) poll(); });
  loadNext(); poll();
})();
