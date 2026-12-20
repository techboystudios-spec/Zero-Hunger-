/* ==========================================================================
   Zero Hunger — shared UI helpers, icons, navigation, toasts, modals
   ========================================================================== */
(function (global) {
  'use strict';

  var P = 'M12 2C7 4 5 8 5 12c0 4 3 7 7 8-1-3 0-6 3-8 2.4-1.6 4-4 4-7 0-1-.3-2-.8-3-1.8 1-3.6 1.4-5.2 1.2C13 5 12.6 3.6 12 2Z';
  var ICONS = {
    leaf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' + P + '"/><path d="M12 20c0-5 3-8 7-10"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 11 12 3l9 8"/><path d="M5 10v10h14V10"/><path d="M9 20v-6h6v6"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>',
    list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6h.01M3 12h.01M3 18h.01"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 5a3.5 3.5 0 0 1 0 7M18 20a6 6 0 0 0-2-4.5"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2 4 5v6c0 5 3.4 8.5 8 11 4.6-2.5 8-6 8-11V5l-8-3Z"/><path d="m9 12 2 2 4-4"/></svg>',
    logout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 17l5-5-5-5M15 12H3"/><path d="M21 4v16"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7 12 3l9 4v10l-9 4-9-4V7Z"/><path d="M3 7l9 4 9-4M12 11v10"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.5"/></svg>',
    eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3l18 18"/><path d="M10.6 6.2A10.6 10.6 0 0 1 12 6c6.5 0 10 6 10 6a17 17 0 0 1-3 3.4M6.4 7.3A17 17 0 0 0 2 12s3.5 6 10 6c1 0 2-.1 2.8-.4"/></svg>',
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
    building: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 21V5l8-3 8 3v16"/><path d="M9 21v-5h6v5M8 8h.01M12 8h.01M16 8h.01M8 12h.01M12 12h.01M16 12h.01"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m4 12 5 5L20 6"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2 2-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21h-3v-.1A1.7 1.7 0 0 0 10 19.4a1.7 1.7 0 0 0-1.9.3l-.1.1-2-2 .1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3v-3h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1 2-2 .1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.5V6h3v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1 2 2-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.5 1H21v3h-.1a1.7 1.7 0 0 0-1.5 1Z"/></svg>',
    code: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 16V4m0 0L7 9m5-5 5 5"/><path d="M4 16v4h16v-4"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/></svg>',
    filter: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 5h18l-7 8v6l-4 2v-8Z"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8"/></svg>',
    log: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2Z"/><path d="M9 8h6M9 12h6M9 16h4"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    google: '<svg viewBox="0 0 24 24"><path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3Z"/><path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.5l-3.2-2.5c-.9.6-2 .9-3.4.9-2.6 0-4.8-1.7-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22Z"/><path fill="#FBBC05" d="M6.4 13.8a6 6 0 0 1 0-3.6V7.6H3.1a10 10 0 0 0 0 8.8l3.3-2.6Z"/><path fill="#EA4335" d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.6l3.3 2.6C7.2 7.7 9.4 6 12 6Z"/></svg>'
  };
  function icon(name) { return ICONS[name] || ICONS.leaf; }

  function esc(s) {
    if (s === null || s === undefined) return '';
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function fmtDate(s) { if (!s) return '—'; try { return new Date(s).toLocaleString(); } catch (e) { return s; } }
  function fmtNumber(n) { var v = Number(n || 0); return v >= 1000 ? v.toLocaleString() : String(v); }
  function statusLabel(s) {
    var v = String(s || 'unknown').replace(/_/g, ' ').trim();
    return v ? v.charAt(0).toUpperCase() + v.slice(1) : 'Unknown';
  }
  function statusIconName(s) {
    var v = (s || '').toLowerCase();
    if (v === 'available' || v === 'partially_reserved') return 'leaf';
    if (v === 'approved' || v === 'ready_for_collection') return 'check';
    if (v === 'collected' || v === 'completed') return 'box';
    if (v === 'pending') return 'clock';
    if (v === 'rejected' || v === 'cancelled' || v === 'suspended') return 'close';
    if (v === 'expired') return 'bell';
    return 'spark';
  }
  function statusPill(s) {
    var v = (s || 'unknown').replace(/\s+/g, '_');
    var known = ['available','approved','collected','completed','pending','partially_reserved','ready_for_collection','rejected','expired','cancelled','suspended'];
    var cls = known.indexOf(v) >= 0 ? 'status-' + v : 'status-info';
    return '<span class="status-pill ' + cls + '"><span class="status-dot" aria-hidden="true"></span><span class="status-pill-icon">' + icon(statusIconName(v)) + '</span><span>' + esc(statusLabel(v)) + '</span></span>';
  }

  function deadlineMeta(deadline, status) {
    var st = (status || '').toLowerCase();
    if (['completed', 'collected', 'cancelled', 'rejected', 'expired', 'withdrawn'].indexOf(st) >= 0) {
      return { label: st === 'expired' ? 'Expired' : 'Closed', cls: 'is-muted', icon: 'clock' };
    }
    if (!deadline) return { label: 'No deadline', cls: 'is-muted', icon: 'clock' };
    var t = new Date(deadline).getTime();
    if (isNaN(t)) return { label: 'Date unavailable', cls: 'is-muted', icon: 'clock' };
    var diffMs = t - Date.now();
    var absMin = Math.round(Math.abs(diffMs) / 60000);
    var hrs = Math.floor(absMin / 60);
    var mins = absMin % 60;
    var rel = hrs >= 24 ? (Math.ceil(hrs / 24) + 'd') : (hrs > 0 ? (hrs + 'h ' + mins + 'm') : (Math.max(1, mins) + 'm'));
    if (diffMs <= 0) return { label: 'Expired', cls: 'is-danger', icon: 'bell', rel: rel + ' ago' };
    if (diffMs <= 2 * 3600000) return { label: 'Pickup soon', cls: 'is-danger', icon: 'clock', rel: 'in ' + rel };
    if (diffMs <= 24 * 3600000) return { label: 'Pickup today', cls: 'is-warn', icon: 'clock', rel: 'in ' + rel };
    return { label: 'Plenty of time', cls: 'is-safe', icon: 'check', rel: 'in ' + rel };
  }
  function deadlineBadge(deadline, status) {
    var m = deadlineMeta(deadline, status);
    return '<span class="urgency-badge ' + m.cls + '">' + icon(m.icon) + '<span>' + esc(m.label) + (m.rel ? ' &middot; ' + esc(m.rel) : '') + '</span></span>';
  }
  function fmtDateWithUrgency(deadline, status) {
    return '<div class="date-urgency"><span>' + esc(fmtDate(deadline)) + '</span>' + deadlineBadge(deadline, status) + '</div>';
  }
  function badge(msg, type) { return '<div class="alert alert-' + (type || 'info') + '">' + esc(msg) + '</div>'; }
  function showMessage(el, msg, type) { if (!el) return; el.innerHTML = badge(msg, type); el.classList.remove('hidden'); }
  function hideMessage(el) { if (el) { el.classList.add('hidden'); el.innerHTML = ''; } }
  function skeleton(kind) {
    if (kind === 'stats') {
      return '<div class="skeleton-grid">' + [1,2,3,4].map(function(){ return '<div class="skeleton-card"><div class="skeleton skeleton-icon"></div><div class="skeleton skeleton-line lg"></div><div class="skeleton skeleton-line sm"></div></div>'; }).join('') + '</div>';
    }
    if (kind === 'cards') {
      return '<div class="item-grid">' + [1,2,3].map(function(){ return '<div class="skeleton-card"><div class="skeleton skeleton-media"></div><div style="padding:16px"><div class="skeleton skeleton-line lg"></div><div class="skeleton skeleton-line"></div><div class="skeleton skeleton-line sm"></div></div></div>'; }).join('') + '</div>';
    }
    return '<div class="panel"><div class="panel-body"><div class="skeleton-table">' + [1,2,3,4,5].map(function(){ return '<div class="skeleton-row"><div class="skeleton skeleton-line"></div><div class="skeleton skeleton-line"></div><div class="skeleton skeleton-line sm"></div></div>'; }).join('') + '</div></div></div>';
  }
  function loading(el, text, kind) {
    if (!el) return;
    if (kind) { el.innerHTML = skeleton(kind); return; }
    el.innerHTML = '<div class="loading-block"><div class="spinner"></div><span>' + esc(text || 'Loading...') + '</span></div>';
  }
  function empty(el, msg, title, actionHtml) {
    if (!el) return;
    el.innerHTML = '<div class="empty-state empty-state-rich">' +
      '<div class="empty-illus" aria-hidden="true">' + icon('leaf') + '</div>' +
      '<strong>' + esc(title || 'Nothing here yet') + '</strong>' +
      '<span>' + esc(msg || 'New records will appear here.') + '</span>' +
      (actionHtml ? '<div class="empty-actions">' + actionHtml + '</div>' : '') +
      '</div>';
  }
  function animateCount(el, to, duration) {
    if (!el) return;
    var end = Number(to || 0);
    if (!isFinite(end)) end = 0;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || duration === 0) { el.textContent = fmtNumber(end); return; }
    var start = 0, startTs = null, dur = duration || 900;
    function step(ts) {
      if (!startTs) startTs = ts;
      var p = Math.min(1, (ts - startTs) / dur);
      var ease = 1 - Math.pow(1 - p, 3);
      var valNow = Math.round(start + (end - start) * ease);
      el.textContent = fmtNumber(valNow);
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = fmtNumber(end);
    }
    requestAnimationFrame(step);
  }
  function val(id) { var e = document.getElementById(id); return e ? String(e.value).trim() : ''; }
  function checked(id) { var e = document.getElementById(id); return !!(e && e.checked); }
  function qs(id) { return document.getElementById(id); }

  function toast(msg, type, title) {
    var stack = qs('toast-stack');
    if (!stack) { stack = document.createElement('div'); stack.id = 'toast-stack'; stack.className = 'toast-stack'; document.body.appendChild(stack); }
    var el = document.createElement('div');
    el.className = 'toast ' + (type || 'success');
    el.innerHTML = '<strong>' + esc(title || (type === 'error' ? 'Something went wrong' : 'Done')) + '</strong>' + esc(msg);
    stack.appendChild(el);
    setTimeout(function () { el.style.opacity = '0'; setTimeout(function () { el.remove(); }, 250); }, 4200);
  }

  function openModal(id) { var m = qs(id); if (m) { m.classList.add('open'); document.body.style.overflow = 'hidden'; } }
  function closeModal(id) { var m = qs(id); if (m) { m.classList.remove('open'); document.body.style.overflow = ''; } }
  function confirmDialog(title, message, onYes) {
    var id = 'zh-confirm-modal';
    var m = qs(id);
    if (!m) {
      m = document.createElement('div'); m.id = id; m.className = 'modal-overlay';
      m.innerHTML = '<div class="modal"><div class="modal-head"><h3></h3><button class="icon-btn" data-close>' + icon('close') + '</button></div><div class="modal-body"><p></p></div><div class="modal-foot"><button class="btn btn-outline" data-close>Cancel</button><button class="btn btn-accent" data-yes>Confirm</button></div></div>';
      document.body.appendChild(m);
    }
    m.querySelector('h3').textContent = title || 'Please confirm';
    m.querySelector('.modal-body p').textContent = message || '';
    var yes = m.querySelector('[data-yes]');
    yes.onclick = function () { closeModal(id); onYes && onYes(); };
    m.querySelectorAll('[data-close]').forEach(function (b) { b.onclick = function () { closeModal(id); }; });
    openModal(id);
  }

  var NAV_LINKS = [
    ['/index.html#home', 'Home'], ['/index.html#how', 'How It Works'], ['/index.html#categories', 'Donation Types'],
    ['/index.html#impact', 'Our Impact'], ['/index.html#donations', 'Available Food'], ['/index.html#blog', 'Blog'], ['/index.html#about', 'About Us']
  ];
  function renderPublicNav() {
    var host = qs('site-nav');
    if (!host) return;
    host.innerHTML = '<header class="site-header"><div class="nav-container">' +
      '<a href="/index.html" class="brand"><span class="brand-mark"><img src="/assets/logo.jpeg" alt="Zero Hunger logo" width="38" height="38"></span><span>Zero Hunger<span class="brand-sub">Food Rescue Platform</span></span></a>' +
      '<nav class="nav-links">' + NAV_LINKS.map(function (l) { return '<a href="' + l[0] + '">' + l[1] + '</a>'; }).join('') + '</nav>' +
      '<div class="nav-actions"><a href="/index.html#auth" class="btn btn-outline btn-sm" data-auth="login">Sign In</a><a href="/index.html#auth" class="btn btn-primary btn-sm" data-auth="register">Get Started</a>' +
      '<button class="icon-btn menu-toggle" id="mobile-menu-btn" aria-label="Open menu">' + icon('menu') + '</button></div></div>' +
      '<div class="mobile-nav" id="mobile-nav">' + NAV_LINKS.map(function (l) { return '<a href="' + l[0] + '">' + l[1] + '</a>'; }).join('') +
      '<a href="/index.html#auth" data-auth="login">Sign In</a><a href="/index.html#auth" data-auth="register" class="btn btn-primary">Get Started</a></div></header>';
    var btn = qs('mobile-menu-btn'), nav = qs('mobile-nav');
    if (btn && nav) btn.onclick = function () { nav.classList.toggle('open'); btn.innerHTML = nav.classList.contains('open') ? icon('close') : icon('menu'); };
    host.querySelectorAll('[data-auth]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        if (location.pathname.endsWith('/index.html') || location.pathname === '/' || location.pathname.endsWith('/')) {
          e.preventDefault(); global.openAuth && global.openAuth(a.getAttribute('data-auth'));
        }
      });
    });
  }

  function renderFooter() {
    var host = qs('site-footer');
    if (!host) return;
    host.innerHTML = '<footer class="site-footer"><div class="container"><div class="footer-grid">' +
      '<div class="footer-brand"><a href="/index.html" class="brand"><span class="brand-mark"><img src="/assets/logo.jpeg" alt="Zero Hunger logo" width="38" height="38"></span><span>Zero Hunger</span></a><p>Connecting surplus food with people who need it. A simple, secure platform for sharing food and reducing waste.</p></div>' +
      '<div class="footer-col"><h4>Explore</h4><a href="/index.html#how">How it works</a><a href="/index.html#categories">Donation types</a><a href="/index.html#donations">Available food</a><a href="/index.html#blog">Blog</a></div>' +
      '<div class="footer-col"><h4>Get involved</h4><a href="/index.html#auth" data-auth="register">Register as donor</a><a href="/index.html#auth" data-auth="register">Register as receiver</a><a href="/index.html#contact">Contact</a></div>' +
      '<div class="footer-col"><h4>Contact</h4><span>Email: <a href="mailto:techboystudios@gmail.com">techboystudios@gmail.com</a></span><span id="footer-social"></span><span>Save food. Share hope. Reduce waste.</span></div>' +
      '</div><div class="footer-bottom"><span>© ' + new Date().getFullYear() + ' Zero Hunger.</span><span>Made for communities that care.</span></div></div></footer>';
    global.applySocialLinks && global.applySocialLinks();
  }

  var APP_NAV = {
    donor: [
      ['overview','Overview','home'], ['create','Create New Donation','plus'], ['donations','My Donations','list'],
      ['status','Donation Status','chart'], ['requests','Receiver Requests','users'], ['history','Donation History','clock'],
      ['profile','Profile Settings','settings']
    ],
    receiver: [
      ['overview','Overview','home'], ['browse','Browse Available Food','search'], ['requests','My Requests','list'],
      ['approved','Approved Requests','check'], ['history','Collection History','clock'], ['profile','Profile Settings','settings']
    ],
    admin: [
      ['overview','Overview','home'], ['users','User Management','users'], ['donors','Donor Management','building'],
      ['receivers','Receiver Management','heart'], ['donations','Donation Management','box'], ['requests','Food Requests','list'],
      ['reports','Reports','chart'], ['logs','Activity Logs','log'], ['disputes','Disputes','shield'],
      ['profile','Profile Settings','settings']
    ]
  };
  function renderAppSidebar(role, active) {
    var host = qs('app-sidebar');
    if (!host) return;
    var u = (global.ZH && ZH.user()) || {};
    var items = APP_NAV[role] || [];
    host.innerHTML = '<a href="/index.html" class="brand"><span class="brand-mark"><img src="/assets/logo.jpeg" alt="Zero Hunger logo" width="38" height="38"></span><span>Zero Hunger<span class="brand-sub">' + esc(role) + ' workspace</span></span></a>' +
      '<div class="sidebar-label">Workspace</div><nav class="sidebar-nav">' + items.map(function (it) {
        var href = '#/' + role + '/' + it[0];
        return '<a href="' + href + '" class="' + (it[0] === active ? 'active' : '') + '">' + icon(it[2]) + '<span>' + it[1] + '</span></a>';
      }).join('') + '</nav><div class="sidebar-foot"><div class="user-chip"><div class="user-avatar">' + esc((u.full_name || u.email || 'U').charAt(0).toUpperCase()) + '</div><div><strong>' + esc(u.full_name || u.email || 'User') + '</strong><span>' + esc(role) + '</span></div></div>' +
      '<button class="btn btn-outline btn-block btn-sm" onclick="doLogout()">' + icon('logout') + ' Sign out</button></div></div>';
    var overlay = qs('sidebar-overlay');
    if (overlay) overlay.onclick = function () { document.body.classList.remove('sidebar-open'); };
    host.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', function () { document.body.classList.remove('sidebar-open'); }); });
  }

  function initShell() {
    renderPublicNav(); renderFooter();
    if (!qs('toast-stack')) { var s = document.createElement('div'); s.id = 'toast-stack'; s.className = 'toast-stack'; document.body.appendChild(s); }
    var menu = qs('app-menu-btn');
    if (menu) menu.onclick = function () { document.body.classList.toggle('sidebar-open'); };
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { document.body.classList.remove('sidebar-open'); document.querySelectorAll('.modal-overlay.open,.auth-overlay.open').forEach(function (m) { m.classList.remove('open'); document.body.style.overflow = ''; }); } });
  }

  function roleHome(role) { return (global.ZH && ZH.homeFor) ? ZH.homeFor(role) : '/index.html'; }

  global.UI = {
    icon: icon, esc: esc, fmtDate: fmtDate, fmtNumber: fmtNumber, statusPill: statusPill, badge: badge,
    showMessage: showMessage, hideMessage: hideMessage, loading: loading, empty: empty, val: val, checked: checked, qs: qs,
    toast: toast, openModal: openModal, closeModal: closeModal, confirmDialog: confirmDialog,
    renderPublicNav: renderPublicNav, renderFooter: renderFooter, renderAppSidebar: renderAppSidebar,
    initShell: initShell, roleHome: roleHome,
    statusLabel: statusLabel, statusIconName: statusIconName, deadlineMeta: deadlineMeta, deadlineBadge: deadlineBadge, fmtDateWithUrgency: fmtDateWithUrgency,
    skeleton: skeleton, animateCount: animateCount
  };
  document.addEventListener('DOMContentLoaded', initShell);
})(window);
