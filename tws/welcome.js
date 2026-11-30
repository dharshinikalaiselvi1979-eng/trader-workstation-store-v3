(function () {
  var docEl = document.documentElement;
  function h(tag, props) { var el = document.createElement(tag); for (var k in (props || {})) { var v = props[k]; if (k === 'text') el.textContent = v; else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v); else if (v !== null && v !== undefined && v !== false) el.setAttribute(k, v); } var add = function (c) { if (!c) return; if (Array.isArray(c)) c.forEach(add); else el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); }; for (var i = 2; i < arguments.length; i++) add(arguments[i]); return el; }
  var svg = function (s) { var d = document.createElement('span'); d.innerHTML = s; return d.firstChild; };
  var SUN = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/></svg>';
  var MOON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7z"/></svg>';
  var LOGO = '<svg width="40" height="40" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 20L12 4L21 20H16L12 12L8 20H3Z" fill="#3b82f6"/></svg>';
  document.getElementById('wlLogo').appendChild(h('img', { class: 'wl-logo-img', src: '/images/tws-logo.webp', alt: 'TWS', width: 720, height: 469, fetchpriority: 'high' })); document.getElementById('wlLogo').appendChild(h('span', { text: 'TraderWorkStation' }));

  // day / night switch (same as the rest of the website)
  var cur = docEl.dataset.theme === 'simple' ? 'simple' : 'fancy';
  var sw = h('div', { class: 'theme-switcher', role: 'group', 'aria-label': 'Day or night theme' }, [['simple', 'Day', SUN], ['fancy', 'Night', MOON]].map(function (t) {
    return h('button', { type: 'button', class: 'theme-btn ico' + (t[0] === cur ? ' active' : ''), 'data-theme': t[0], 'aria-label': t[1] + ' theme', 'aria-pressed': String(t[0] === cur), onclick: function () {
      docEl.dataset.theme = t[0]; try { localStorage.setItem('tws_theme', t[0]); } catch (e) {}
      sw.querySelectorAll('.theme-btn').forEach(function (b) { var on = b.dataset.theme === t[0]; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); }); } }, svg(t[2]), h('span', { class: 'tl', text: t[1] }));
  }));
  document.getElementById('wlTheme').appendChild(sw);

  // both choices remember the visit, then open the home page
  function go(skipped) {
    var saved = true;
    try { localStorage.setItem('tws_welcomed', '1'); if (skipped) localStorage.setItem('tws_login_dismiss', String(Date.now())); } catch (e) { saved = false; }
    location.href = saved ? '/' : '/?welcomed=1';   // ?welcomed=1 stops a redirect loop when the browser blocks storage
  }
  var skip = document.getElementById('wlSkip'), msg = document.getElementById('wlMsg'), gbox = document.getElementById('wlGoogle');
  skip.addEventListener('click', function () { go(true); });

  fetch('/api/auth/me').then(function (r) { return r.json(); }).then(function (d) { if (d.user) go(false); }).catch(function () {});
  fetch('/api/auth/config').then(function (r) { return r.json(); }).then(function (cfg) {
    if (!cfg.enabled) { skip.textContent = 'Continue to the website'; skip.classList.add('primary'); return; }   // Google not set up yet: just one clear button
    document.getElementById('wlNote').hidden = false; gbox.hidden = false;
    var s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.defer = true;
    s.onload = function () {
      google.accounts.id.initialize({ client_id: cfg.clientId, auto_select: false, callback: function (resp) {
        msg.textContent = '';
        fetch('/api/auth/google', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ credential: resp.credential }) })
          .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || 'Sign-in failed'); return d; }); })
          .then(function () { go(false); }).catch(function (e) { msg.textContent = e.message + ' You can still press Skip for now.'; });
      } });
      google.accounts.id.renderButton(gbox, { theme: 'filled_blue', size: 'large', shape: 'pill', text: 'continue_with', width: 300 });
    };
    s.onerror = function () { msg.textContent = 'Google sign-in could not load. You can press Skip for now.'; };
    document.head.appendChild(s);
  }).catch(function () { skip.textContent = 'Continue to the website'; skip.classList.add('primary'); });
})();
